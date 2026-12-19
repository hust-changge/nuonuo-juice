"""从本机的思源系 Noto Sans SC 获取五个字的轮廓。仅导出标题图所需的路径。"""
import json, os, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

font = TTFont(sys.argv[1] if len(sys.argv)>1 else os.path.join(os.environ['WINDIR'], 'Fonts', 'NotoSansSC-VF.ttf'))
glyphset = font.getGlyphSet(location={"wght":900})
cmap = font.getBestCmap()
out={}
for ch in '挪果汁铺':
    pen = SVGPathPen(glyphset)
    glyphset[cmap[ord(ch)]].draw(pen)
    out[ch]=pen.getCommands()
Path(__file__).with_name('glyphs.json').write_text(json.dumps(out, ensure_ascii=False),encoding='utf8')
