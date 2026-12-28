"""Generate original, local illustrations for portfolio cards and book entries."""
from pathlib import Path
from html import escape
import re
import textwrap

ROOT = Path(__file__).resolve().parents[1]

# Each illustration uses a 240 by 120 drawing area, centred in a 320 by 160 canvas.
art = {
    "spring-rest-postgres": ("#123d35", "#4cbb89", '<ellipse cx="115" cy="39" rx="33" ry="11"/><path d="M82 39v38c0 15 66 15 66 0V39M82 57c0 15 66 15 66 0"/><path d="m163 51 10 10-10 10m-13 0 10-20"/>'),
    "courseApi": ("#173456", "#5ca9ff", '<rect x="69" y="30" width="44" height="58" rx="5"/><path d="M79 43h24M79 53h24M79 63h17M113 58h19m0-19v38m0-38h13m-13 38h13"/><rect x="145" y="29" width="24" height="20" rx="4"/><rect x="145" y="67" width="24" height="20" rx="4"/>'),
    "finetuning_tiny_llama": ("#39244e", "#c58aff", '<rect x="76" y="33" width="33" height="55" rx="5"/><rect x="125" y="33" width="33" height="55" rx="5"/><path d="M83 44h19m-19 11h19m-19 11h19m30-22h19m-19 11h19m-19 11h19M109 60h16m-9-8 8 8-8 8"/>'),
    "crag": ("#182b4d", "#78aaff", '<rect x="56" y="43" width="31" height="35" rx="5"/><path d="M64 53h15m-15 8h15m8 0h18m0 0 16-20m-16 20 16 20"/><circle cx="129" cy="39" r="9"/><circle cx="129" cy="81" r="9"/><path d="M138 39h24m-24 42h24"/><rect x="162" y="48" width="20" height="24" rx="4"/>'),
    "census-data-analysis": ("#263a51", "#71d3db", '<path d="M66 89h112M74 88V62h15v26m11 0V45h15v43m11 0V54h15v34m11 0V31h15v57"/><path d="m74 50 32-16 28 5 31-18"/>'),
    "euros_stream": ("#123e36", "#7ae3a3", '<rect x="57" y="26" width="126" height="70" rx="3"/><path d="M120 26v70M57 45h18v32H57m126-32h-18v32h18"/><circle cx="120" cy="61" r="12"/><circle cx="150" cy="49" r="4"/><circle cx="143" cy="72" r="5"/><path d="m146 50-14 8m9 12-10-7"/>'),
    "road-risk-explorer": ("#26364c", "#f5ad69", '<path d="M58 91c35-5 21-49 61-45s23 38 63 34M60 75c22-6 20-45 58-43s34 34 65 31" stroke-width="4"/><path d="M66 83c27-7 23-47 52-43s32 34 59 32" stroke-dasharray="5 6"/><circle cx="143" cy="48" r="7"/><circle cx="92" cy="58" r="5"/>'),
    "building_llm_from_scratch": ("#322752", "#b5a1ff", '<path d="M80 35v51m40-51v51m40-51v51M80 35l40 25-40 26m40-51 40 25-40 26"/><circle cx="80" cy="35" r="6"/><circle cx="80" cy="86" r="6"/><circle cx="120" cy="60" r="8"/><circle cx="160" cy="60" r="8"/>'),
    "fast_blog": ("#3b294c", "#e6a2f5", '<rect x="74" y="26" width="92" height="70" rx="6"/><path d="M74 40h92m-79 12h58m-58 11h48m-48 11h35"/><circle cx="84" cy="33" r="2"/>'),
    "email_agent": ("#26314e", "#88b8ff", '<rect x="69" y="43" width="72" height="44" rx="5"/><path d="m70 46 35 24 35-24M149 31l17 0m-9-9v18"/><circle cx="163" cy="71" r="13"/><path d="m157 71 4 4 8-9"/>'),
    "ai_book_recommender": ("#48302d", "#ffba85", '<path d="M63 37c22-7 39-3 57 9 18-12 35-16 57-9v45c-23-5-40-1-57 10-17-11-34-15-57-10zM120 46v46"/><path d="M73 49c13-3 25-1 36 5m-36 7c13-3 25-1 36 5m22-12c11-6 23-8 36-5"/>'),
    "ai_torch_chatbot": ("#42294a", "#f3a3d0", '<path d="M64 35h68v40H91l-13 12V75H64zM138 48h35v35h-12l-11 10V83h-9"/><path d="M77 49h42m-42 12h29"/>'),
    "pedur_api": ("#1d3745", "#6ddac8", '<rect x="64" y="38" width="34" height="42" rx="5"/><rect x="142" y="38" width="34" height="42" rx="5"/><path d="M98 51h44m-9-8 9 8-9 8M142 68H98m9-8-9 8 9 8"/>'),
    "omarchist": ("#2c354c", "#a8bbff", '<rect x="64" y="27" width="112" height="69" rx="7"/><path d="M64 42h112m-98 13 9 8-9 8m17 4h20m21-20h24m-24 10h24m-24 10h24"/>'),
}
def project_svg(name, colors, drawing):
    dark, light = colors
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160">
<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="{dark}"/><stop offset="1" stop-color="#141b2b"/></linearGradient>
<pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0v16" fill="none" stroke="{light}" stroke-opacity=".13"/></pattern></defs>
<rect width="320" height="160" fill="url(#bg)"/><rect width="320" height="160" fill="url(#grid)"/>
<circle cx="160" cy="80" r="58" fill="{light}" opacity=".08"/>
<g transform="translate(40 20)" fill="none" stroke="{light}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">{drawing}</g>
<path d="M14 18h14m-14 0v14m292 110h-14m14 0v-14" fill="none" stroke="{light}" opacity=".55"/>
</svg>
'''

for name, (dark, light, drawing) in art.items():
    (ROOT / "assets/projects" / f"{name}.svg").write_text(project_svg(name, (dark, light), drawing))

# These are original typographic illustrations, not reproductions of published covers.
palettes = [
    ("#173e48","#e6c879"), ("#403066","#d6baff"), ("#8c3f2e","#ffcf91"),
    ("#194b74","#96d7ff"), ("#274838","#bce59b"), ("#27274c","#b4a8ff"),
    ("#703754","#ffc0d5"), ("#70422b","#ffd3a1"), ("#24506a","#a9e2f7"),
    ("#873f24","#ffcf99"), ("#415132","#d5e59d"), ("#664527","#ffe0a1"),
    ("#493151","#edc1f6"), ("#234b4a","#91e2d1"), ("#893f25","#ffdb78"),
    ("#253b63","#a7c8ff"), ("#50334e","#efb6e3"), ("#276046","#b0e3a0"),
]
def book_svg(title, author, i):
    bg, ink = palettes[i % len(palettes)]
    lines = textwrap.wrap(title.upper(), width=15, break_long_words=False)
    size = 13 if len(lines) > 3 else 16
    def title_line(n, line):
        fit = ' textLength="110" lengthAdjust="spacingAndGlyphs"' if len(line) * size * .68 > 110 else ''
        return f'<text x="18" y="{48 + n*(size+3)}"{fit}>{escape(line)}</text>'
    title_text = ''.join(title_line(n, line) for n, line in enumerate(lines))
    # Geometric motifs vary by title.
    if i % 3 == 0:
        motif = '<circle cx="88" cy="171" r="36"/><circle cx="88" cy="171" r="25"/><circle cx="88" cy="171" r="13"/>'
    elif i % 3 == 1:
        motif = '<path d="M16 186 52 143l26 29 21-24 26 38zM16 194h109"/>'
    else:
        motif = '<path d="M22 190c19-42 31-42 50 0s31 42 50 0M22 179c19-42 31-42 50 0s31 42 50 0"/>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 220">
<rect width="144" height="220" rx="3" fill="{bg}"/><path d="M8 0v220" stroke="#000" opacity=".2" stroke-width="4"/>
<path d="M18 23h35" stroke="{ink}" stroke-width="3"/>
<g fill="{ink}" font-family="Georgia,serif" font-weight="bold" font-size="{size}">{title_text}</g>
<g fill="none" stroke="{ink}" stroke-width="1.5" opacity=".8">{motif}</g>
<path d="M18 207h108" stroke="{ink}" opacity=".5"/>
</svg>
'''

books = (ROOT / "books.html").read_text()
for i, match in enumerate(re.finditer(r'<div class="book-item">\s*<h3><a[^>]*>(.*?)</a></h3>\s*<p class="book-author">by (.*?)</p>', books, re.S)):
    from html import unescape
    title, author = unescape(match[1]), unescape(match[2])
    (ROOT / "assets/books" / f"book-{i+1:02}.svg").write_text(book_svg(title, author, i))
