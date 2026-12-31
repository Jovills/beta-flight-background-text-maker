import sys, json, pathlib, shutil, custom, contextlib, io
v, shard, shards, bf = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), pathlib.Path(sys.argv[4]).resolve()
D=['USE_SERIALRX_CRSF','USE_DSHOT','USE_OSD_HD','USE_RACE_PRO','USE_GPS','USE_LED_STRIP','USE_VTX','USE_PINIO','USE_ACRO_TRAINER']; S=['USE_SERIALRX_CRSF','USE_DSHOT','USE_OSD_HD']; K=custom.KNOWN
al=lambda k:[r for r in K[k] if r[1] and (len(r)<3 or v in r[2])]; jobs=[]
if v in('4.5.5','2026.6.2'): jobs+=[(b,D) for b in ['SPEEDYBEEF405V4','JHEF411','FLYWOOF745','BETAFPVG473','KAKUTEH7','HUMMINGBIRD_200RS','BETAFPVH725','NUCLEOF446','AIRBOTSUPERF4','HGLRCF722MINI']]+[('KAKUTEH7',['USE_DSHOT','USE_OSD_HD',r[1]]) for r in al('radio')]
if v!='2025.12.5': jobs+=[('KAKUTEH7',['USE_SERIALRX_SBUS','USE_DSHOT','USE_OSD_HD',r[1]]) for r in al('telemetry')]
jobs+=[('KAKUTEH7',['USE_SERIALRX_CRSF','USE_DSHOT',*r[1].split()]) for r in al('osd')]+[('KAKUTEH7',['USE_SERIALRX_CRSF','USE_OSD_HD',r[1]]) for r in al('motor')]+[('KAKUTEH7',S+[r[1]]+(['USE_GPS'] if r[1] in('USE_POSITION_HOLD','USE_FLIGHT_PLAN') else [])) for r in al('options')]
if v!='4.5.5': jobs.append(('KAKUTEH7',D+['USE_POSITION_HOLD','USE_OPTICALFLOW']))
out=pathlib.Path('out'); lines=[]
for b,o in jobs[shard::shards]:
    shutil.rmtree(bf/'obj',ignore_errors=True); order=custom.read('```json\n'+json.dumps(dict(version=v,board=b,options=o,defines=[]))+'\n```')
    with contextlib.redirect_stdout(io.StringIO()) as log: custom.build(order,bf,out)
    r=json.loads((out/(order['id']+'.json')).read_text()); l=f"{'BAD' if 'error' in r else 'good'} {v} {b} {' '.join(x for x in o if x not in S)} {r.get('error') or r['size']}"; print(l,flush=True); lines.append(l)
    if 'error' in r: print(log.getvalue()[-1500:],flush=True)
pathlib.Path('result').mkdir(); pathlib.Path(f'result/{v}-{shard}.txt').write_text('\n'.join(lines)+'\n')
bad=[l for l in lines if l.startswith('BAD')]
for l in bad[:9]: print('::error::'+l)
print(f'::notice::{len(lines)-len(bad)} of {len(lines)} good for {v}')
