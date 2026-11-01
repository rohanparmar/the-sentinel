import json,urllib.request,os,sys
op=urllib.request.build_opener();op.addheaders=[("User-Agent","Mozilla/5.0 perception-guard-lookdev")];urllib.request.install_opener(op)
base='/workspace/perception-guard/demo_v2/public/assets'
def get(u,p):
    os.makedirs(os.path.dirname(p),exist_ok=True)
    if not os.path.exists(p): urllib.request.urlretrieve(u,p)
def j(u): return json.load(urllib.request.urlopen(u))
models=['electric_stove','pot_enamel_01','brass_pan_01','wooden_cutting_board','potted_plant_01','food_apple_01','lemon','yellow_onion','jug_01','vintage_electric_kettle','wooden_spoon','hanging_industrial_lamp','wooden_bowl_01','food_avocado_01']
for m in models:
    try:
        f=j(f'https://api.polyhaven.com/files/{m}')['gltf']; r='2k' if '2k' in f else '1k'
        g=f[r]['gltf']; d=f'{base}/models/{m}'
        get(g['url'],f'{d}/{m}.gltf')
        for k,v in g['include'].items(): get(v['url'],f'{d}/{k}')
        print('ok',m,r)
    except Exception as e: print('fail',m,e)
for t in ['wood_floor','marble_01','long_white_tiles','white_plaster_02','laminate_floor_02']:
    try:
        f=j(f'https://api.polyhaven.com/files/{t}')
        for mp,key in [('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('arm','arm')]:
            if mp in f and '2k' in f[mp]: get(f[mp]['2k']['jpg']['url'],f'{base}/tex/{t}/{key}.jpg')
        print('ok',t)
    except Exception as e: print('fail',t,e)
for h in ['kiara_interior','small_empty_room_3','white_home_studio']:
    try:
        f=j(f'https://api.polyhaven.com/files/{h}')['hdri']['2k']['hdr']['url']; get(f,f'{base}/hdri/{h}_2k.hdr'); print('ok',h)
    except Exception as e: print('fail',h,e)
