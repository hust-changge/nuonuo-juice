"""双击入口。后台服务器只运行一次，重复打开会显示当前的二维码。"""
import subprocess
import sys
import time
import webbrowser
import serve


def launch():
    info = serve.state()
    if not serve.online(info):
        ip = serve.choose_ip()
        proc = subprocess.Popen(
            [sys.executable, '-B', str(serve.HERE / 'serve.py'), '--ip', ip],
            creationflags=subprocess.CREATE_NO_WINDOW, cwd=str(serve.HERE),
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        for _ in range(100):
            if proc.poll() is not None:
                print(proc.stderr.read().decode('utf-8', 'replace'))
                raise RuntimeError('启动失败，请检查局域网连接，以及端口是否被占用。')
            info = serve.state()
            if info.get('ip') == ip and serve.online(info):
                break
            time.sleep(.12)
        else:
            proc.terminate()
            raise RuntimeError('启动超时，请确认电脑已连上局域网。')
    serve.make_page(info)
    webbrowser.open(serve.PAGE.as_uri())


if __name__ == '__main__':
    launch()
