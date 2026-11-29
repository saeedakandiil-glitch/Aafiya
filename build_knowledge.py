from pathlib import Path
from bs4 import BeautifulSoup
import re, json, hashlib, html

ROOT = Path(__file__).parent
PAGES = [
  {
    'id':'family','file':'Aafiya_Family_v2_0.html','titleAr':'عافية أسرة','titleEn':'Aafiya Family',
    'summaryAr':'ملاحظة نمو الطفل وسلوكه واحتياجاته من الميلاد حتى 18 سنة، وتنظيم ملاحظات الأسرة والمدرسة والاستعداد لمراجعة مختص.',
    'summaryEn':'Explore child development, behaviour and needs from birth to age 18; organise family and school observations and prepare for a professional assessment.'
  },
  {
    'id':'mental','file':'Aafiya_Mental_Wellbeing_v2_8.html','titleAr':'عافية للصحة النفسية','titleEn':'Aafiya Mental Wellbeing',
    'summaryAr':'تثقيف واستكشاف أولي للصحة النفسية للبالغين، مع مؤشرات الرفاه وفحوص أعراض ومقابلة ذاتية منظمة ومكتبة معرفية.',
    'summaryEn':'Adult mental wellbeing education and initial exploration, including wellbeing measures, symptom screens, a structured self-interview and a knowledge library.'
  },
  {
    'id':'recovery','file':'Aafiya_Recovery_V5.html','titleAr':'عافية للتعافي','titleEn':'Aafiya Recovery',
    'summaryAr':'فهم الاستخدام الإشكالي للإباحية والسلوك الجنسي القهري المحتمل، والمحفزات والرغبات والتعثر وخطة التعافي والدعم.',
    'summaryEn':'Understand problematic pornography use or possible compulsive sexual behaviour, triggers, urges, lapses, recovery planning and support.'
  },
  {
    'id':'bpd','file':'Aafiya_BPD_Encyclopedia.html','titleAr':'أكثر نورًا من الظل — فهم الشخصية الحدية','titleEn':'More Light than Shadow — Understanding BPD',
    'summaryAr':'موسوعة تثقيفية حول سمات اضطراب الشخصية الحدية وتنظيم المشاعر والعلاقات ومهارات DBT وخطط الأمان والعلاج.',
    'summaryEn':'Educational content about BPD patterns, emotion regulation, relationships, DBT skills, safety planning and treatment.'
  },
  {
    'id':'relationships','file':'Aafiya_Relationships_V1_0.html','titleAr':'عافية في العلاقات','titleEn':'Aafiya Relationships',
    'summaryAr':'استكشاف فردي أو مشترك للعلاقات مع إعطاء الأولوية للأمان والحدود والثقة والتواصل والاستعداد للتغيير.',
    'summaryEn':'Individual or shared relationship exploration, prioritising safety, boundaries, trust, communication and readiness for change.'
  },
]

def clean_text(s):
    s = html.unescape(s)
    s = s.replace('\\n',' ').replace('\\r',' ').replace('\\t',' ')
    s = s.replace('\\"','"').replace("\\'", "'").replace('\\`','`').replace('\\\\','\\')
    s = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1),16)), s)
    s = re.sub(r'\\x([0-9a-fA-F]{2})', lambda m: chr(int(m.group(1),16)), s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s

def split_chunks(txt, max_len=900):
    if len(txt) <= max_len: return [txt]
    # split on sentence punctuation and keep coherent blocks
    parts = re.split(r'(?<=[.!؟?؛])\s+', txt)
    chunks=[]; cur=''
    for p in parts:
        if not p: continue
        if len(cur)+len(p)+1 <= max_len:
            cur=(cur+' '+p).strip()
        else:
            if cur: chunks.append(cur)
            if len(p) > max_len:
                for i in range(0,len(p),max_len): chunks.append(p[i:i+max_len])
                cur=''
            else: cur=p
    if cur: chunks.append(cur)
    return chunks

def norm(s):
    s=s.lower()
    s=re.sub(r'[\u064b-\u065f\u0670\u0640]','',s)
    s=s.translate(str.maketrans({'أ':'ا','إ':'ا','آ':'ا','ى':'ي','ة':'ه'}))
    s=re.sub(r'[^\w\u0600-\u06ff]+',' ',s)
    return ' '.join(s.split())

segments=[]
for p in PAGES:
    file=ROOT/p['file']
    raw=file.read_text(encoding='utf-8', errors='ignore')
    soup=BeautifulSoup(raw,'html.parser')
    body=soup.find('main') or soup.body or soup
    candidates=[]
    # Extract visible structured content, retaining the nearest heading as a contextual label.
    for el in body.find_all(['h1','h2','h3','h4','h5','h6','p','li','label','button','summary','blockquote','td','th','dt','dd']):
        if el.find_parent(['script','style','noscript','svg']): continue
        t=clean_text(el.get_text(' ',strip=True))
        if len(t)>=24: candidates.append(t)
    # Extract human-readable strings embedded in scripts (dynamic question banks, reports, and content blocks).
    for script in soup.find_all('script'):
        if script.get('src'): continue
        js=script.string or script.get_text('\n') or ''
        for m in re.finditer(r"(['\"])(.*?)(?<!\\)\1", js, re.S):
            t=clean_text(m.group(2))
            if len(t)<26 or len(t)>5000: continue
            has_ar=bool(re.search(r'[\u0600-\u06ff]',t))
            words=re.findall(r'[A-Za-z]{3,}',t)
            has_en_sentence=len(words)>=12 and len(t)>=85
            if not (has_ar or has_en_sentence): continue
            # Exclude code-like strings, CSS fragments and markup templates.
            if any(x in t for x in ['=>','function(', 'querySelector(', 'document.', 'window.', '<script', '</div>', 'border-radius:', 'font-size:']): continue
            candidates.append(t)
    seen=set()
    for raw_t in candidates:
        for chunk in split_chunks(raw_t):
            chunk=chunk.strip()
            key=norm(chunk)
            if len(key)<20 or key in seen: continue
            seen.add(key)
            segments.append({
              'id': f"{p['id']}-{len(segments)+1}",
              'platform':p['id'],
              'source':p['file'],
              'text':chunk,
              'search':key
            })

payload={
  'version':'2.3.0',
  'generated':'2026-11-29',
  'noticeAr':'هذه مقتطفات تثقيفية مستخرجة من صفحات عافية. لا تمثل تشخيصًا أو بديلًا عن التقييم المهني.',
  'noticeEn':'These are educational excerpts from Aafiya pages. They are not a diagnosis or a substitute for professional assessment.',
  'platforms':PAGES,
  'segments':segments
}
out=ROOT/'AAFIYA_Knowledge.json'
out.write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print('segments',len(segments),'size',out.stat().st_size)
for p in PAGES:
 print(p['id'],sum(1 for x in segments if x['platform']==p['id']))
