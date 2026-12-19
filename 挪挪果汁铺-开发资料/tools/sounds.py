"""用 Python 标准库合成短音效和 8 小节循环乐段，不需要外部音源。"""
from pathlib import Path
from math import exp,sin,pi,tanh
import wave, array, sys

out = Path(__file__).resolve().parents[2] / '挪挪果汁铺' / 'audio'
out.mkdir(exist_ok=True, parents=True)
def pitch(n):
    return 440 * 2 ** ((n-69)/12)
def render(name, duration, notes, hz=22050, loop=False):
    size = round(hz * duration)
    samples = [0.0]*size
    for start,note,length,vol,slide,timbre in notes:
        off = round(start*hz)
        f = pitch(note)
        phase=0
        for j in range(round(length*hz)):
            i = j+off
            if i>=size and not loop: break
            t = j / hz
            u = t / length
            phase += 2*pi*f*2**(slide*(1-exp(-u*4))/12)/hz
            env = min(1, t/.006)*min(1,(length-t)/.015)*exp(-4.0*u)
            if timbre=='bell':
                y = sin(phase)+.19*sin(phase*2)*exp(-u*3)+.08*sin(phase*3.01)*exp(-u*7)
            elif timbre=='bass':
                y = sin(phase)+.24*sin(phase*2)
            elif timbre=='bubble':
                y = sin(phase)+.09*sin(phase*2.0)
            else:
                y = sin(phase)+.31*sin(phase*2.01)+.13*sin(phase*3)*exp(-9*u)
            samples[i%size] += y*env*vol
    signal=array.array('h',(int(tanh(v)*29400) for v in samples))
    if sys.byteorder!='little': signal.byteswap()
    with wave.open(str(out/(name+'.wav')), 'wb') as f:
        f.setparams((1,2,hz,0,'NONE',''))
        f.writeframes(signal.tobytes())

render('tap',.11,[(0,77,.105,.42,4,'bubble')])
render('slide',.13,[(0,64,.123,.48,10,'bubble')])
render('return',.20,[(0,70,.14,.33,-8,'bubble'),(.072,60,.125,.30,-2,'bubble')])
for i,m in enumerate((72,76,79,84,88)):
    render('pop'+str(i),.30,[(0,m-5,.12,.53,5,'bubble'),(.044,m,.23,.44,0,'bell'),(.103,m+7,.185,.28,0,'bubble')])
render('done',1.18,[(i*.087,m,.55,.38,0,'bell') for i,m in enumerate((67,72,76,79,84,88,91))]+[(.60,72,.56,.2,0,'pluck')])
render('over',.73,[(i*.134,m,.43,.38,0,'bell') for i,m in enumerate((76,72,67))])
render('bonus',.58,[(i*.075,m,.32,.42,0,'bell') for i,m in enumerate((67,74,79,86))])
beat=60/108
notes=[]
chords=[(48,55,60,64),(43,55,59,62),(45,52,57,60),(41,53,57,60),
        (48,55,60,64),(40,52,55,59),(41,53,57,60),(43,55,59,62)]
tune=[(76,79,0,76,74,72,0,0),(71,0,74,0,79,0,0,0),
      (72,76,79,0,81,79,0,76),(77,76,0,72,0,0,0,0),
      (67,0,72,76,0,79,76,0),(71,0,74,76,0,71,0,0),
      (69,72,0,77,76,0,72,0),(74,0,71,0,67,0,0,0)]
for b,ch in enumerate(chords):
    at=b*4
    for when,m in ((0,ch[0]),(2,ch[0]+7)):
        notes.append(((at+when)*beat,m,.87,.35,0,'bass'))
    for when in (.75,1.5,2.75,3.5):
        for i,m in enumerate(ch[1:]):
            notes.append(((at+when)*beat+.009*i,m,.29,.09,0,'pluck'))
    for j,m in enumerate(tune[b]):
        if m:notes.append(((at+j*.5)*beat,m,.52,.28,0,'bell'))
render('music',beat*32,notes,16000,True)
print('已生成',len(list(out.glob('*.wav'))),'段音频')
