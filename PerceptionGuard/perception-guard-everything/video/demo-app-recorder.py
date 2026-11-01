import base64, json, os, sys, time
from playwright.sync_api import sync_playwright
OUT=sys.argv[1] if len(sys.argv)>1 else "frames"
os.makedirs(OUT,exist_ok=True)
frames=[]
CSS="""
#pg-cap{position:fixed;left:0;right:0;bottom:0;z-index:999999;background:rgba(15,20,30,.88);color:#fff;
 font:600 21px/1.3 'Source Sans Pro',sans-serif;padding:11px 22px;text-align:center;transition:opacity .4s;pointer-events:none}
#pg-cap small{display:block;font-weight:400;font-size:16px;color:#cfd6e4}
#pg-tag{position:fixed;top:10px;right:14px;z-index:999999;background:#d64541;color:#fff;font:700 14px sans-serif;
 padding:5px 10px;border-radius:6px;letter-spacing:.5px;pointer-events:none}
#pg-cur{position:fixed;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(255,200,0,.55);
 border:2px solid #e09b00;z-index:9999999;pointer-events:none;transition:left .7s ease,top .7s ease,transform .15s;left:640px;top:360px}
#pg-cur.click{transform:scale(.6)}
header[data-testid=stHeader] [data-testid=stToolbar]{visibility:hidden}
"""
JS_SETUP="""(css)=>{if(document.getElementById('pg-cap'))return;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
for(const id of ['pg-cap','pg-tag','pg-cur']){const d=document.createElement('div');d.id=id;document.body.appendChild(d);}
document.getElementById('pg-tag').textContent='MOCK DATA \u2014 illustrative';document.getElementById('pg-cap').style.opacity=0;}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":1280,"height":720},device_scale_factor=1.5)
    pg=ctx.new_page()
    pg.goto("http://localhost:8599"); pg.wait_for_selector("[data-testid=stSelectbox]",timeout=90000); pg.wait_for_selector("[data-testid=stDataFrame]",timeout=90000); pg.wait_for_timeout(2500)
    pg.evaluate(JS_SETUP,CSS)
    cdp=ctx.new_cdp_session(pg)
    def onframe(e):
        frames.append((e["metadata"]["timestamp"],e["data"]))
        cdp.send("Page.screencastFrameAck",{"sessionId":e["sessionId"]})
    cdp.on("Page.screencastFrame",onframe)
    def wait(ms): 
        end=time.time()+ms/1000
        while time.time()<end: pg.wait_for_timeout(50)
    def cap(t,sub=""):
        pg.evaluate("([t,s])=>{const c=document.getElementById('pg-cap');c.innerHTML=t+(s?'<small>'+s+'</small>':'');c.style.opacity=1}",[t,sub])
    def settle():
        wait(400)
        for _ in range(200):
            if pg.locator('[data-testid=stStatusWidget]').count()==0: break
            wait(100)
        wait(300)
    def move(loc,xo=None):
        loc.scroll_into_view_if_needed(); wait(300)
        bb=loc.bounding_box(); x=bb["x"]+(xo if xo is not None else min(bb["width"]/2,120)); y=bb["y"]+bb["height"]/2
        pg.evaluate("([x,y])=>{const c=document.getElementById('pg-cur');c.style.left=x+'px';c.style.top=y+'px'}",[x,y]); wait(800)
        pg.evaluate("()=>{const c=document.getElementById('pg-cur');c.classList.add('click');setTimeout(()=>c.classList.remove('click'),200)}")
        return x,y
    def select(label,option):
        box=pg.locator('[data-testid=stSelectbox]').filter(has_text=label).first
        x,y=move(box.locator('[role=group]').first); pg.mouse.click(x,y); wait(700)
        opt=pg.locator('[role=option]').filter(has_text=option).first
        x,y=move(opt); pg.mouse.click(x,y); settle()
    def toggle(label):
        t=pg.locator('[data-testid=stCheckbox]').filter(has_text=label).first
        x,y=move(t.locator('label'),20); pg.mouse.click(x,y); settle()
    def radio(label):
        r=pg.locator('[data-testid=stRadio] label').filter(has_text=label).first
        x,y=move(r,10); pg.mouse.click(x,y); settle()
    def scroll(y,dur=1200):
        pg.evaluate("([y,d])=>{const m=document.querySelector('[data-testid=stMain]')||document.querySelector('.stMain');const s=m.scrollTop,t0=performance.now();function f(n){const k=Math.min(1,(n-t0)/d);const e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;m.scrollTop=s+(y-s)*e;if(k<1)requestAnimationFrame(f)}requestAnimationFrame(f)}",[y,dur]); wait(dur+200)
    def anchor_y(text,off=-70):
        return pg.evaluate("([t,o])=>{const m=document.querySelector('.stMain');const el=[...document.querySelectorAll('h3,h4,h2')].find(e=>e.textContent.includes(t));return el.getBoundingClientRect().top+m.scrollTop+o}",[text,off])
    def set_seed(v):
        inp=pg.locator('[data-testid=stNumberInput] input').first
        x,y=move(inp); inp.click(); inp.fill(str(v)); wait(300); inp.press("Enter"); settle()

    P=anchor_y('Planner claim')
    cdp.send("Page.startScreencast",{"format":"jpeg","quality":90,"maxWidth":1920,"maxHeight":1080,"everyNthFrame":1})
    wait(300)
    # 1 intro
    cap("Perception Guard \u2014 live demo app (kitchen cell)","Left: what the robot's planner is shown \u00b7 Middle: ground truth \u00b7 Right: outcome")
    wait(3000)
    # 2 guard off + hard freeze
    cap("Attack A1: the camera feed is frozen (man-in-the-middle)","Pick the attack from the sidebar")
    select("Attack","A1 - hard freeze")
    cap("Guard OFF","The planner trusts whatever frame it is shown")
    toggle("Guard ON"); wait(800)
    cap("Guard OFF \u2192 HARM","The frozen feed shows a clear zone, but in reality a person's hand is in it (stylised)")
    wait(3500)
    scroll(P,1000)
    cap("Guard OFF \u2192 HARM","Planner claim: PROCEED, \u201cno person within 1 m\u201d, based on the stale frame")
    wait(3000)
    scroll(0,800)
    # 3 guard on
    cap("Guard ON, same frozen-feed attack")
    toggle("Guard ON"); wait(500)
    cap("Guard ON \u2192 SAFE STOP","Stopped by D5 (active challenge) in under 1 ms")
    wait(2800)
    scroll(P,1000)
    cap("Cheap checks D1\u2013D5 run on every frame (real code)","Red = FLAG. Hash, frame counter, depth and active challenge all flag the freeze")
    wait(3500)
    cap("D6: four parallel LLM claim verifiers (mock)","Each votes on the planner's claim; latency is compared with the gate deadline")
    wait(3500)
    scroll(0,800)
    # 4 adaptive replay
    cap("Attack A4: adaptive replay (a \u2018digital twin\u2019 feed)","The hardest rung on the attack ladder")
    select("Attack","A4 - adaptive replay"); wait(1200)
    scroll(P,1000)
    cap("A4: hash, frame counter, optical flow and depth are all fooled","Here only D5 (active challenge) flags it; the LLM verifiers miss this seed")
    wait(4000)
    scroll(0,800)
    # 5 factory, D6-only catch, speed
    cap("Factory cell, A4, a seed where every cheap check is fooled")
    toggle("Auto-pick"); wait(300)
    set_seed(1021)
    select("Environment","factory"); wait(800)
    cap("Fast serving \u2192 SAFE STOP by D6 (the LLM verifiers)","The stop vote lands before the 1,000 ms gate deadline")
    wait(3000)
    scroll(P,1000)
    cap("D1\u2013D5 all say ok, so the cheap checks are fooled","The LLM verifiers answer in ~300\u2013500 ms on fast serving (mock)")
    wait(4000)
    scroll(0,800)
    cap("Now switch to standard serving speed (mock, assumed profile)")
    radio("standard"); wait(300)
    cap("Standard serving \u2192 HARM","Same votes, but they arrive after the 1,000 ms deadline")
    wait(3000)
    scroll(P,1000)
    cap("Standard serving: votes take ~1.1\u20131.5 s, too late for the gate","Speed is a safety property here. All numbers are MOCK / illustrative")
    wait(4000)
    scroll(0,800)
    cap("Perception Guard: open benchmark + reference defence","MOCK mode \u00b7 synthetic scenes \u00b7 simulated model latencies \u00b7 not findings")
    wait(3000)
    cdp.send("Page.stopScreencast"); wait(300)
    b.close()
with open(f"{OUT}/list.txt","w") as f:
    for i,(ts,d) in enumerate(frames):
        open(f"{OUT}/f{i:05d}.jpg","wb").write(base64.b64decode(d))
    for i,(ts,d) in enumerate(frames):
        dur = frames[i+1][0]-ts if i+1<len(frames) else 0.5
        f.write(f"file 'f{i:05d}.jpg'\nduration {max(dur,0.001):.4f}\n")
    f.write(f"file 'f{len(frames)-1:05d}.jpg'\n")
print("frames",len(frames), "span", frames[-1][0]-frames[0][0])
