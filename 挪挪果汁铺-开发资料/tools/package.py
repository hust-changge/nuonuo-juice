"""打包导入用源码，排除本地私有配置、开发材料、测试和密钥。"""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import json

workspace=Path(__file__).resolve().parents[2]
source=workspace/'挪挪果汁铺'
target=workspace/'挪挪果汁铺-微信小游戏.zip'
manifest=['game.js','game.json','project.config.json']
for pattern in ('js/*.js','images/*.png','audio/*.wav'):
    manifest.extend(sorted(file.relative_to(source).as_posix() for file in source.glob(pattern)))
assert json.loads((source/'project.config.json').read_text('utf-8'))['compileType']=='game'
assert json.loads((source/'game.json').read_text('utf-8'))['deviceOrientation']=='portrait'
with ZipFile(target,'w',ZIP_DEFLATED,compresslevel=9) as package:
    for name in manifest:
        path=source/name
        assert path.resolve().is_relative_to(source.resolve()) and path.is_file()
        package.write(path,name)
with ZipFile(target,'r') as package:
    assert package.testzip() is None
    assert package.namelist()==manifest
    for name in manifest:
        assert package.read(name)==(source/name).read_bytes()
print('导入压缩包已逐文件核验',target,len(manifest),'个文件，共',target.stat().st_size,'字节')
