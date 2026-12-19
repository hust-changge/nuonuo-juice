"""仅在局域网提供一份自包含的试玩页。双击相邻的启动脚本即可重开。"""
import base64
import datetime
import http.server
import ipaddress
import json
import os
from pathlib import Path
import secrets
import socket
import sys
import time
import urllib.request
import webbrowser

sys.dont_write_bytecode = True
import segno

HERE = Path(__file__).resolve().parent
GAME = HERE.parent / '电脑版试玩.html'
PAGE = HERE / '手机扫码试玩.html'
QR = HERE / '局域网试玩二维码.png'
STATE = HERE / 'preview.json'
STOP = HERE / 'stop.flag'
PORT = 18746
NETWORKS = [ipaddress.ip_network(block) for block in
            ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')]


def private(addr):
    return any(ipaddress.ip_address(addr) in network for network in NETWORKS)


def choose_ip():
    # 优先选有网关的物理网卡，避开本机的虚拟交换机和代理网卡。
    if '--ip' in sys.argv:
        ip = sys.argv[sys.argv.index('--ip') + 1]
        if not private(ip):
            raise ValueError('仅支持局域网 IPv4 地址')
        return ip
    previous = state().get('ip')
    if previous and private(previous) and previous in socket.gethostbyname_ex(socket.gethostname())[2]:
        return previous
    if os.name == 'nt':
        import subprocess
        cmd = ('Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway '
               '-and $_.NetAdapter.HardwareInterface -and $_.NetAdapter.Status -eq "Up" } '
               '| ForEach-Object { $_.IPv4Address.IPAddress }')
        try:
            result = subprocess.run(
                ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', cmd],
                capture_output=True, timeout=20, creationflags=subprocess.CREATE_NO_WINDOW)
            for line in result.stdout.decode('ascii', 'ignore').splitlines():
                if line.strip() and private(line.strip()):
                    return line.strip()
        except (OSError, ValueError, subprocess.TimeoutExpired):
            pass
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        # UDP connect 仅查询路由，不发送数据。
        s.connect(('192.0.2.1', 53))
        ip = s.getsockname()[0]
        if private(ip):
            return ip
    raise RuntimeError('找不到局域网地址。请先连接有线网络或 Wi-Fi，或指定 --ip 局域网地址。')


def state():
    try:
        return json.loads(STATE.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}


def online(info):
    try:
        addr = info['ip']
        token = info['token']
        if not private(addr) or not token.isalnum():
            return False
        url = f'http://{addr}:{PORT}/play/{token}'
        req = urllib.request.Request(url, method='HEAD')
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=1) as res:
            return res.status == 200 and res.headers.get('X-Preview') == 'nuonuo'
    except (KeyError, OSError, ValueError):
        return False


def make_page(info):
    url = info['url']
    qr = segno.make_qr(url, error='M', boost_error=True)
    qr.save(str(QR), scale=15, border=5, dark='#091e19', light='#ffffff')
    data = base64.b64encode(QR.read_bytes()).decode('ascii')
    PAGE.write_text(f'''<!doctype html><html lang="zh-CN"><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>挪挪果汁铺 · 手机试玩</title><style>
*{{box-sizing:border-box}}body{{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;color:#164c3d;
background-color:#e0f5e8;background-image:radial-gradient(#aed5be 1px,transparent 1.5px);
background-size:22px 22px;font-family:system-ui,"Microsoft YaHei",sans-serif}}
main{{width:min(100%,452px);padding:28px 22px 24px;border-radius:30px;background:#fff;box-shadow:0 12px 45px #28654619;text-align:center}}
h1{{font-size:30px;letter-spacing:2px;margin:9px 0 6px}}p{{font-size:15px;line-height:1.7;margin:8px 0}}
img{{display:block;margin:auto;width:min(100%,{qr.symbol_size(scale=8,border=5)[0]}px,53vh);image-rendering:pixelated}}
a{{color:#11714b;text-underline-offset:4px;font-size:13px;overflow-wrap:anywhere}}
span{{display:inline-block;padding:5px 13px;background:#fff1ca;border-radius:18px;font-weight:600;font-size:13px;color:#885210}}
footer{{margin-top:19px;border-top:1px solid #deebe4;padding-top:14px;line-height:1.65;font-size:13px;color:#58746b}}
</style><main><span>局域网 · 手机网页版</span><h1>挪挪果汁铺</h1>
<p>手机连上与电脑互通的 Wi-Fi<br>用系统相机扫码，在浏览器里打开</p>
<img src="data:image/png;base64,{data}" alt="手机试玩二维码">
<a href="{url}">{url}</a><footer>请保持电脑开机、联网，且不进入睡眠。<br>
本次入口最晚于 {info['expires']} 关闭。<br>需要再次试玩时，双击「开启手机试玩.cmd」。</footer></main></html>''', encoding='utf-8')


class PageHandler(http.server.BaseHTTPRequestHandler):
    server_version = 'Preview'
    sys_version = ''

    def log_message(self, *args):
        pass

    def do_HEAD(self):
        self.do_GET(head=True)

    def do_GET(self, head=False):
        server = self.server
        ok = (self.headers.get('Host') == server.host
              and secrets.compare_digest(self.path.encode('utf-8'), server.path))
        self.send_response(200 if ok else 404)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Frame-Options', 'DENY')
        if ok:
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('X-Preview', 'nuonuo')
            self.send_header('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; "
                             "style-src 'unsafe-inline'; media-src data:; img-src data:; base-uri 'none'; "
                             "form-action 'none'; frame-ancestors 'none'")
        self.send_header('Content-Length', str(len(server.page) if ok else 0))
        self.end_headers()
        if ok and not head:
            try:
                self.wfile.write(server.page)
            except OSError:
                pass


class Preview(http.server.ThreadingHTTPServer):
    allow_reuse_address = False
    def verify_request(self, request, client_address):
        request.settimeout(8)
        return private(client_address[0])


def main():
    prev = state()
    if '--stop' in sys.argv:
        if online(prev):
            STOP.write_text(prev['token'], encoding='ascii')
            for _ in range(30):
                time.sleep(.1)
                if not online(prev):
                    break
        return
    if online(prev) and '--ip' not in sys.argv:
        make_page(prev)
        if '--open' in sys.argv:
            webbrowser.open(PAGE.as_uri())
        return
    ip = choose_ip()
    content = GAME.read_bytes()
    with Preview((ip, PORT), PageHandler) as server:
        end = time.time() + 24 * 3600
        token = secrets.token_hex(12)
        server.host = f'{ip}:{PORT}'
        server.path = ('/play/' + token).encode('ascii')
        server.page = content
        server.timeout = .5
        info = dict(ip=ip, token=token, url=f'http://{ip}:{PORT}/play/{token}',
                    expires=datetime.datetime.fromtimestamp(end).strftime('%Y-%m-%d %H:%M'))
        STOP.unlink(missing_ok=True)
        make_page(info)
        STATE.write_text(json.dumps(info, indent=2), encoding='utf-8')
        if '--open' in sys.argv:
            webbrowser.open(PAGE.as_uri())
        while time.time() < end:
            if STOP.exists() and STOP.read_text(encoding='ascii') == token:
                STOP.unlink(missing_ok=True)
                break
            server.handle_request()


if __name__ == '__main__':
    main()
