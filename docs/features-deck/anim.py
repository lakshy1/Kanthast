"""Post-process raw.pptx per spec.json: Morph/fade transitions, auto-playing entrance builds,
looping motion paths, autoplay video and native gradient fills (none of which pptxgenjs writes)."""
import json, os, re, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, SPEC = os.path.join(HERE, 'raw.pptx'), os.path.join(HERE, 'spec.json')
DST = os.path.join(HERE, os.environ.get('DECK', 'Kanthast-Features.pptx'))
BLOCK = re.compile(r'<p:(sp|pic|cxnSp|graphicFrame)>.*?</p:\1>', re.S)
CNV = re.compile(r'<p:cNvPr id="(\d+)" name="([^"]*)"')

MC = 'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"'
P14 = 'xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main"'
TRANS = {
    'fade': f'<mc:AlternateContent {MC}><mc:Choice {P14} Requires="p14"><p:transition spd="slow" p14:dur="900"><p:fade/></p:transition></mc:Choice>'
            '<mc:Fallback><p:transition spd="med"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>',
    'morph': f'<mc:AlternateContent {MC}><mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159">'
             f'<p:transition spd="slow" {P14} p14:dur="1250"><p159:morph option="byObject"/></p:transition></mc:Choice>'
             '<mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>',
}


def timing(steps, loops, video, info):
    last = [3]

    def nid():
        last[0] += 1
        return last[0]

    def tgt(spid):
        return f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl>'

    def par(spid, attrs, at, body):
        node = 'afterEffect' if not effs else 'withEffect'
        effs.append(f'<p:par><p:cTn id="{nid()}" {attrs} fill="hold" nodeType="{node}"><p:stCondLst><p:cond delay="{at}"/></p:stCondLst>'
                    f'<p:childTnLst>{body()}</p:childTnLst></p:cTn></p:par>')

    def entrance(spid, fx, dur):
        def vis():
            return (f'<p:set><p:cBhvr><p:cTn id="{nid()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>{tgt(spid)}'
                    '<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>')

        def filt(f):
            return f'<p:animEffect transition="in" filter="{f}"><p:cBhvr><p:cTn id="{nid()}" dur="{dur}"/>{tgt(spid)}</p:cBhvr></p:animEffect>'

        def prop(attr, frm, to):
            return (f'<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="{nid()}" dur="{dur}" decel="100000" fill="hold"/>{tgt(spid)}'
                    f'<p:attrNameLst><p:attrName>{attr}</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val><p:strVal val="{frm}"/></p:val></p:tav>'
                    f'<p:tav tm="100000"><p:val><p:strVal val="{to}"/></p:val></p:tav></p:tavLst></p:anim>')
        return {
            'fade': (10, 0, lambda: vis() + filt('fade')),
            'wipe': (22, 8, lambda: vis() + filt('wipe(left)')),
            'wipeDown': (22, 1, lambda: vis() + filt('wipe(up)')),
            'rise': (42, 0, lambda: vis() + filt('fade') + prop('ppt_x', '#ppt_x', '#ppt_x') + prop('ppt_y', '#ppt_y+.06', '#ppt_y')),
            'fly': (42, 0, lambda: vis() + filt('fade') + prop('ppt_x', '#ppt_x+.05', '#ppt_x') + prop('ppt_y', '#ppt_y', '#ppt_y')),
            'zoom': (53, 16, lambda: vis() + prop('ppt_w', '#ppt_w*0.6', '#ppt_w') + prop('ppt_h', '#ppt_h*0.6', '#ppt_h') + filt('fade')),
        }[fx]

    effs, bld, media = [], [], ''
    if video:
        spid, at = info['video'][0], video['at']
        par(spid, 'presetID="1" presetClass="mediacall" presetSubtype="0"', at,
            lambda: f'<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="{nid()}" dur="1" fill="hold"/>{tgt(spid)}</p:cBhvr></p:cmd>')
    seen = set()
    for st in sorted(steps, key=lambda s: s['at']):
        for name in st['names']:
            assert name not in seen, f'{name} animated twice'
            seen.add(name)
            spid, kind, has_text = info[name]
            pid, sub, body = entrance(spid, st['fx'], st['dur'])
            par(spid, f'presetID="{pid}" presetClass="entr" presetSubtype="{sub}" grpId="0"', st['at'], body)
            if kind == 'sp' and has_text:
                bld.append(f'<p:bldP spid="{spid}" grpId="0" animBg="1"/>')
    for lp in loops:
        spid = info[lp['name']][0]
        # orbits run at constant speed; packets ease in and out
        ease = '' if lp['kind'] == 'orbit' else ' accel="20000" decel="20000"'
        par(spid, 'presetID="0" presetClass="path" presetSubtype="0"', lp['at'],
            lambda lp=lp, spid=spid, ease=ease:
            f'<p:animMotion origin="layout" path="{lp["path"]}" pathEditMode="relative"><p:cBhvr><p:cTn id="{nid()}" dur="{lp["dur"]}" repeatCount="indefinite"{ease} fill="hold"/>'
            f'{tgt(spid)}<p:attrNameLst><p:attrName>ppt_x</p:attrName><p:attrName>ppt_y</p:attrName></p:attrNameLst></p:cBhvr></p:animMotion>')
    if not effs:
        return ''
    if video:
        rep = ' repeatCount="indefinite"' if video['loop'] else ''
        mute = '1' if video.get('mute', True) else '0'
        media = (f'<p:video><p:cMediaNode vol="80000" mute="{mute}"><p:cTn id="{nid()}"{rep} fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn>'
                 f'{tgt(info["video"][0])}</p:cMediaNode></p:video>')
    return ('<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
            '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
            '<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>'
            f'<p:par><p:cTn id="{nid()}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' + ''.join(effs) +
            '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn>'
            '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
            '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
            + media +
            '</p:childTnLst></p:cTn></p:par></p:tnLst>' + (f'<p:bldLst>{"".join(bld)}</p:bldLst>' if bld else '') + '</p:timing>')


def gradient(block, g):
    stops = ''.join(f'<a:gs pos="{p * 1000}"><a:srgbClr val="{c}"/></a:gs>' for p, c in g['stops'])
    fill = f'<a:gradFill rotWithShape="1"><a:gsLst>{stops}</a:gsLst><a:lin ang="{g["angle"] * 60000}" scaled="0"/></a:gradFill>'
    out, count = re.subn(r'(</a:prstGeom>)\s*<a:solidFill>.*?</a:solidFill>', lambda m: m.group(1) + fill, block, count=1, flags=re.S)
    assert count == 1, 'gradient target has no solid fill'
    return out


def slide_xml(xml, sp):
    counter = [1]

    def renum(m):
        counter[0] += 1
        return f'<p:cNvPr id="{counter[0]}" name="{m.group(2)}"'
    head, rest = xml.split('</p:nvGrpSpPr>', 1)
    xml = head + '</p:nvGrpSpPr>' + CNV.sub(renum, rest)

    info = {}

    def visit(m):
        b = m.group(0)
        if '<a:videoFile' in b:
            b = CNV.sub(lambda c: f'<p:cNvPr id="{c.group(1)}" name="video"', b, count=1)
        c = CNV.search(b)
        name = c.group(2)
        info[name] = (c.group(1), m.group(1), '<p:txBody>' in b and '<a:t>' in b)
        return gradient(b, sp['grad'][name]) if name in sp['grad'] else b
    xml = BLOCK.sub(visit, xml)
    extra = TRANS[sp['tr']] + timing(sp['steps'], sp['loops'], sp['video'], info)
    assert xml.rstrip().endswith('</p:sld>')
    return xml.rstrip()[:-len('</p:sld>')] + extra + '</p:sld>'


spec = json.load(open(SPEC))
done = 0
with zipfile.ZipFile(SRC) as zin, zipfile.ZipFile(DST, 'w', zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        if item.filename.endswith('/'):
            continue
        data = zin.read(item.filename)
        m = re.fullmatch(r'ppt/slides/slide(\d+)\.xml', item.filename)
        if m:
            data = slide_xml(data.decode('utf8'), spec[int(m.group(1)) - 1]).encode('utf8')
            done += 1
        zout.writestr(item, data)
assert done == len(spec), f'{done} slides processed, spec has {len(spec)}'
os.remove(SRC)
os.remove(SPEC)
print('wrote', DST)
