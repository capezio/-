# index.html + xlsx.full.min.js -> 판매량체크.html (파일 하나로 실행되는 버전)
from pathlib import Path
d = Path(__file__).parent
s = (d / 'index.html').read_text(encoding='utf-8')
lib = (d / 'xlsx.full.min.js').read_text(encoding='utf-8').replace('</script', '<\\/script')
tag = '<script src="xlsx.full.min.js"></script>'
assert tag in s
(d / '판매량체크.html').write_text(s.replace(tag, '<script>' + lib + '</script>', 1), encoding='utf-8')
print('built 판매량체크.html')
