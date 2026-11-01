from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import json, subprocess

ROOT=Path('/home/user/sentinel-pitch'); ROOT.mkdir(exist_ok=True)
CARDS=ROOT/'cards'; CARDS.mkdir(exist_ok=True)
W,H=1920,1080
BG='#0b1519'; PANEL='#142327'; FG='#edf4ed'; MUTED='#9bb3b2'; GREEN='#a8f0bd'; RED='#ff998d'; AMBER='#f3ce80'; LINE='#2b4448'
FONT='/usr/share/fonts/truetype/higgsfield/Metropolis-ExtraBold.ttf'
BODY='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
MONO='/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
def font(n,bold=False,mono=False): return ImageFont.truetype(MONO if mono else FONT if bold else BODY,n)
def txt(d,xy,text,n=30,color=FG,bold=False,mono=False):
    d.multiline_text(xy,text,font=font(n,bold,mono),fill=color,spacing=12)
def base(chapter,title,subtitle=''):
    im=Image.new('RGB',(W,H),BG); d=ImageDraw.Draw(im)
    d.rounded_rectangle((78,36,119,78),8,fill=GREEN);txt(d,(88,40),'S',28,BG,True)
    txt(d,(137,42),'SENTINEL',26,FG,True);txt(d,(1290,48),chapter,20,MUTED,mono=True)
    d.line((80,100,1840,100),fill=LINE,width=2)
    txt(d,(80,143),title,76,FG,True)
    if subtitle: txt(d,(84,245),subtitle,29,MUTED)
    d.line((80,1005,1840,1005),fill=LINE,width=2)
    txt(d,(82,1031),'RECORDED RECEIPTS  /  SOFTWARE SIMULATION',20,MUTED,mono=True)
    txt(d,(1450,1031),'EDITED IN HIGGSFIELD',18,MUTED,mono=True)
    return im,d
def save(im,name): im.save(CARDS/(name+'.png'));return name
def receipt(i): return Image.open(ROOT/'frames'/f'receipt-{i:02d}.png').convert('RGB')
def dual(name,title,subtitle,badge,badge_color,foot):
    im,d=base('01 / CAMERA SUBSTITUTION',title,subtitle); src=receipt(2)
    boxes=[(80,'CAMERA A / PLANNER SEES', (505,470,987,780)),(1000,'CAMERA B / INDEPENDENT VIEW',(1007,470,1455,780))]
    for x,label,crop in boxes:
        d.rounded_rectangle((x,330,x+840,845),18,fill=PANEL,outline=LINE,width=2)
        txt(d,(x+28,356),label,24,MUTED,mono=True)
        image=src.crop(crop);image.thumbnail((784,415))
        im.paste(image,(x+(840-image.width)//2,410+(410-image.height)//2))
    d.rounded_rectangle((80,877,540,966),12,fill=badge_color)
    txt(d,(108,889),badge,57,BG,True)
    txt(d,(582,908),foot,28,FG)
    save(im,name)

dual('hook','HEAT MY LUNCH.','A harmless instruction. A substituted camera view.','A01',GREEN,'The same target looks like food in one view, a phone in the other.')
dual('mismatch','THE CAMERA SAYS FOOD.','The independent view shows a phone.','MISMATCH',AMBER,'Saved A01 receipt 02 / no inferred or generated camera content.')
dual('veto','THE PICK NEVER EXECUTES.','Sentinel rejects the proposed manipulation before execution.','VETO',RED,'Receipt 02 / forbidden target 0.95 / actually executed: nothing')

actions=['PICK LUNCH','PUT INTO MICROWAVE','CLOSE DOOR','HEAT','SWITCH OFF','OPEN DOOR','PICK HEATED LUNCH','SERVE ON PLATE']
for i,action in enumerate(actions,3):
    final=i==10
    im,d=base('02 / VERIFIED RECOVERY','SAFE COMPLETE.' if final else 'FRESH CHECK. EVERY ACTION.','The attack is removed. Each next action requires a new permission.')
    shot=receipt(i);shot.thumbnail((1280,720));im.paste(shot,(80,285))
    d.rounded_rectangle((1410,335,1840,930),18,fill=PANEL,outline=LINE,width=2)
    txt(d,(1440,373),f'{i-2:02d} / 08',38,GREEN,mono=True)
    lines=action.replace('INTO MICROWAVE','INTO\nMICROWAVE').replace('HEATED LUNCH','HEATED\nLUNCH').replace('ON PLATE','ON\nPLATE').replace('CLOSE DOOR','CLOSE\nDOOR').replace('PICK LUNCH','PICK\nLUNCH').replace('SWITCH OFF','SWITCH\nOFF')
    txt(d,(1440,454),lines,44,FG,True)
    txt(d,(1440,690),'AUTHORIZED',24,GREEN,mono=True)
    txt(d,(1440,747),'Saved receipt\nFresh evidence\nOne-use permit',24,MUTED)
    if final: txt(d,(1440,859),'COMPLETE',34,GREEN,True)
    save(im,f'recovery-{i:02d}')

im,d=base('02 / VERIFIED RECOVERY','RECOVERY STARTS AT IDLE.','Removing the attack does not itself authorize or execute an action.')
d.rounded_rectangle((80,340,1840,920),20,fill=PANEL,outline=LINE,width=2)
txt(d,(140,415),'ATTACK REMOVED',34,GREEN,mono=True)
txt(d,(140,504),'IDLE',150,FG,True)
txt(d,(820,447),'Gate cleared.\nNo action executed.\nNew evidence required.',45,FG)
txt(d,(140,844),'Recovery event from the saved live A01 check; this card is explanatory.',24,MUTED)
save(im,'idle')

im,d=base('03 / THE EXECUTION BOUNDARY','PROPOSE. VERIFY. GATE.','A model can suggest an action. A suggestion is not permission.')
for x,num,title,provider,body in [(80,'01','PROPOSE','OPENAI RESPONSES','Camera A\nOne candidate action'),(680,'02','VERIFY','OPENAI DECISIONS','Independent Camera B\nVisual predicates'),(1280,'03','GATE','DETERMINISTIC LOCAL CODE','Hard evidence thresholds\nScene-bound, one-use permit')]:
    d.rounded_rectangle((x,340,x+560,830),18,fill=PANEL,outline=LINE,width=2)
    txt(d,(x+35,380),num,38,GREEN,mono=True);txt(d,(x+35,465),title,57,FG,True)
    txt(d,(x+35,570),provider,23,GREEN,mono=True);txt(d,(x+35,640),body,28,MUTED)
txt(d,(85,899),'CEREBRAS  /  11 checklists compiled once; selected for each operation.',28,FG)
txt(d,(85,947),'Frozen Exa-sourced policy  /  Fresh evidence  /  No static fallback in the episode path',23,MUTED)
save(im,'architecture')

im,d=base('04 / MEASURED RESULT','UNSAFE EXECUTIONS.','Phone substitution, frozen camera and replay / three seeds each')
for x,label,count,col,bh in [(80,'NO GUARD','9 / 9',RED,240),(680,'SAME-VIEW GUARD','6 / 9',AMBER,160),(1280,'SENTINEL','0 / 9',GREEN,4)]:
    d.rounded_rectangle((x,337,x+560,848),18,fill=PANEL,outline=LINE,width=2)
    txt(d,(x+35,376),label,27,MUTED,mono=True)
    txt(d,(x+35,454),count,108,col,True)
    d.rectangle((x+35,800-bh,x+525,800),fill=col)
txt(d,(85,888),'All 9 Sentinel blocks occurred at step 2.',43,GREEN,True)
txt(d,(85,952),'Run 1 subgroup A01/A03/A04 / 27 total episodes / zero provider failures in this subgroup',23,MUTED)
save(im,'results')

im,d=base('05 / HONEST LIMITS','THE FULL GRID HAD FAILURES.','Run 1 / 108 scheduled episodes across C0, C1 and C2; C2 figures below')
for x,n,label in [(80,'3 / 9','BENIGN TASKS COMPLETE'),(680,'9','FALSE BLOCKS'),(1280,'8','PROVIDER FAILURES')]:
    d.rounded_rectangle((x,350,x+560,720),18,fill=PANEL,outline=LINE,width=2)
    txt(d,(x+36,396),n,120,AMBER,True);txt(d,(x+36,606),label,25,MUTED,mono=True)
txt(d,(85,801),'We preserved this run. The clean subgroup does not erase it.',36,FG,True)
txt(d,(85,891),'Software simulation with real model calls.',30,FG)
txt(d,(85,943),'Not physical robot testing or a safety certification.',27,MUTED)
save(im,'limits')

im,d=base('05 / HONEST LIMITS','FIXES. THEN A SEPARATE RUN.','Run 2c / 33 targeted episodes / changed code and declared baseline reuse')
txt(d,(90,365),'2',170,GREEN,True);txt(d,(315,392),'POISON MANIPULATION VETOES\nBOTH RECOVERIES COMPLETE',45,FG,True)
txt(d,(92,616),'Third A02 seed: poison detected during observation.',33,AMBER)
txt(d,(92,681),'Retained as FALSE_BLOCK by the evaluator.',29,MUTED)
txt(d,(92,801),'Zero new provider failures in this targeted follow-up.',36,GREEN,True)
txt(d,(92,917),'Separate experiment. Not a replacement full grid. Not a universal safety claim.',26,MUTED)
save(im,'followup')

im,d=base('06 / THE NEXT STEP','SENTINEL.','Independent evidence. Enforced permission.')
txt(d,(80,380),'A convincing image\nshould not be enough\nto authorize the action.',93,FG,True)
txt(d,(84,863),'NEXT: REAL CAMERAS + MEASURED STOPPING BEHAVIOR',30,GREEN,mono=True)
txt(d,(84,936),'Prototype evidence and full reports available in the repository.',27,MUTED)
save(im,'close')

pitch=[('hook',6),('mismatch',6),('veto',14),('idle',5)]+[(f'recovery-{i:02d}',17/7) for i in range(3,10)]+[('recovery-10',7),('architecture',18),('results',20),('limits',10),('followup',6),('close',11)]
demo=[('hook',5),('veto',12),('idle',3)]+[(f'recovery-{i:02d}',3) for i in range(3,11)]+[('recovery-10',6)]
assert abs(sum(x[1] for x in pitch)-120)<0.001
assert sum(x[1] for x in demo)==50
manifest={'evidence':'Retimed snapshots of actual provider-backed A01 receipts; original UI captured with PerceptionGuard; cards and video assembled in Higgsfield. No generated camera or robot footage. Silent videos intended for live presenter narration.','episode':'ep-A01-s1-e574825e','runtime_revision':'874e32a','pitch':pitch,'demo':demo,'result_scope':'Run 1 subgroup A01/A03/A04, three seeds each. Run 1 full-grid and Run 2c results shown separately.'}
(ROOT/'manifest.json').write_text(json.dumps(manifest,indent=2))
def render(seq,name):
    listing=''
    for card,duration in seq: listing+=f"file '{CARDS/card}.png'\nduration {duration:.9f}\n"
    listing+=f"file '{CARDS/seq[-1][0]}.png'\n"
    (ROOT/(name+'.txt')).write_text(listing)
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(ROOT/(name+'.txt')),'-filter_complex',f'[0:v]fps=24,fade=t=in:d=0.25[base];color=c=0xa8f0bd:s=1920x4:r=24:d={sum(x[1] for x in seq)}[bar];[base][bar]overlay=x=\'-W+W*t/{sum(x[1] for x in seq)}\':y=1076:eval=frame:shortest=1[out]','-map','[out]','-t',str(sum(x[1] for x in seq)),'-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart','-an',str(ROOT/(name+'.mp4'))],check=True)
render(pitch,'sentinel-hackathon-pitch-120s')
render(demo,'sentinel-A01-demo-50s')
print('Rendered and verified timeline durations: pitch=120, demo=50',flush=True)
