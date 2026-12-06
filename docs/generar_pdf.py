"""Genera docs/Documento_Final_CanchApp.pdf a partir de docs/Documento_Final_CanchApp.md.

Uso (desde la raíz del proyecto):  python docs/generar_pdf.py
Requiere: pip install reportlab pillow
"""
import os
import re
import sys

from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (Image, KeepTogether, PageBreak, Paragraph, Preformatted,
                                SimpleDocTemplate, Spacer, Table, TableStyle)
from reportlab.platypus.tableofcontents import TableOfContents

BASE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(BASE, 'Documento_Final_CanchApp.md')
OUTPUT = os.path.join(BASE, 'Documento_Final_CanchApp.pdf')

PORTADA = {
    'titulo': 'Implementación del prototipo CanchApp',
    'subtitulo': 'Desarrollo del software con programación orientada a objetos',
    'integrantes': ['Juan Pablo Delgado Contreras', 'Diana Lucia Capera Capera', 'Cristian Andrés Calderón Pérez'],
    'institucion': ['Corporación Universitaria Iberoamericana',
                    'Facultad de Ingeniería – Ingeniería de Software',
                    'Proyecto de Software'],
    'docente': 'Ana Milena Mosquera Sevilla',
    'fecha': 'Diciembre de 2026',
}


# ----------------------------------------------------------------------------
# Fuentes: Times New Roman para el texto y Consolas para el código (Windows).
# Si no existen, se usan las fuentes estándar de PDF.
# ----------------------------------------------------------------------------
def register_fonts():
    fonts_dir = os.path.join(os.environ.get('WINDIR', r'C:\Windows'), 'Fonts')
    wanted = {
        'Body': 'times.ttf', 'Body-Bold': 'timesbd.ttf', 'Body-Italic': 'timesi.ttf',
        'Body-BoldItalic': 'timesbi.ttf', 'Mono': 'consola.ttf', 'Mono-Bold': 'consolab.ttf',
    }
    try:
        for name, file in wanted.items():
            pdfmetrics.registerFont(TTFont(name, os.path.join(fonts_dir, file)))
        pdfmetrics.registerFontFamily('Body', normal='Body', bold='Body-Bold',
                                      italic='Body-Italic', boldItalic='Body-BoldItalic')
        pdfmetrics.registerFontFamily('Mono', normal='Mono', bold='Mono-Bold', italic='Mono', boldItalic='Mono-Bold')
        return 'Body', 'Mono'
    except Exception:  # noqa: BLE001 - cualquier fallo de fuente usa las estándar
        return 'Times-Roman', 'Courier'


BODY, MONO = register_fonts()
ACCENT = colors.HexColor('#2f5d1e')
GRID = colors.HexColor('#9aa59a')
HEADER_BG = colors.HexColor('#e4eedc')

styles = {
    'body': ParagraphStyle('body', fontName=BODY, fontSize=12, leading=18, alignment=TA_JUSTIFY,
                           firstLineIndent=0.5 * inch, spaceAfter=6),
    'bullet': ParagraphStyle('bullet', fontName=BODY, fontSize=12, leading=17, alignment=TA_LEFT,
                             leftIndent=0.45 * inch, bulletIndent=0.2 * inch, spaceAfter=3),
    'h1': ParagraphStyle('h1', fontName=BODY, fontSize=14, leading=20, alignment=TA_CENTER,
                         spaceBefore=6, spaceAfter=12),
    'h2': ParagraphStyle('h2', fontName=BODY, fontSize=12.5, leading=18, alignment=TA_LEFT,
                         spaceBefore=12, spaceAfter=6),
    'h3': ParagraphStyle('h3', fontName=BODY, fontSize=12, leading=17, alignment=TA_LEFT,
                         spaceBefore=10, spaceAfter=4),
    'cell': ParagraphStyle('cell', fontName=BODY, fontSize=9.5, leading=11.5, alignment=TA_LEFT),
    'cellh': ParagraphStyle('cellh', fontName=BODY, fontSize=9.5, leading=11.5, alignment=TA_LEFT),
    'code': ParagraphStyle('code', fontName=MONO, fontSize=8, leading=9.8),
    'caption': ParagraphStyle('caption', fontName=BODY, fontSize=9, leading=11, alignment=TA_CENTER),
    'ref': ParagraphStyle('ref', fontName=BODY, fontSize=12, leading=18, alignment=TA_LEFT,
                          leftIndent=0.5 * inch, firstLineIndent=-0.5 * inch, spaceAfter=6),
    'cover': ParagraphStyle('cover', fontName=BODY, fontSize=12, leading=20, alignment=TA_CENTER),
    'cover_title': ParagraphStyle('cover_title', fontName=BODY, fontSize=16, leading=24, alignment=TA_CENTER),
    'toc1': ParagraphStyle('toc1', fontName=BODY, fontSize=12, leading=18, leftIndent=0),
    'toc2': ParagraphStyle('toc2', fontName=BODY, fontSize=11, leading=16, leftIndent=0.3 * inch),
}


def inline(text):
    """Convierte **negrita**, *cursiva* y `código` a marcado de reportlab."""
    text = text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    text = re.sub(r'`([^`]+)`', lambda m: f'<font face="{MONO}" size="10">{m.group(1)}</font>', text)
    text = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', text)
    text = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<i>\1</i>', text)
    return text


class Document(SimpleDocTemplate):
    """Registra los títulos en la tabla de contenido."""

    def afterFlowable(self, flowable):
        level = getattr(flowable, 'toc_level', None)
        if level is not None:
            text = flowable.getPlainText()
            key = f'h{id(flowable)}'
            self.canv.bookmarkPage(key)
            self.notify('TOCEntry', (level, text, self.page, key))


def heading(text, level):
    style = {0: 'h1', 1: 'h2', 2: 'h3'}[level]
    markup = f'<b>{inline(text)}</b>' if level < 2 else f'<b><i>{inline(text)}</i></b>'
    paragraph = Paragraph(markup, styles[style])
    if level < 2:
        paragraph.toc_level = level
    return paragraph


def build_table(rows):
    data = []
    for index, row in enumerate(rows):
        style = styles['cellh'] if index == 0 else styles['cell']
        data.append([Paragraph(f'<b>{inline(c)}</b>' if index == 0 else inline(c), style) for c in row])
    columns = len(rows[0])
    width = 6.5 * inch
    # Columnas más anchas para las que tienen más texto.
    lengths = [max(len(r[i]) if i < len(r) else 0 for r in rows) for i in range(columns)]
    lengths = [min(max(l, 14), 60) for l in lengths]
    total = sum(lengths)
    col_widths = [width * l / total for l in lengths]
    table = Table(data, colWidths=col_widths, repeatRows=1)
    table.setStyle(TableStyle([
        ('GRID', (0, 0), (-1, -1), 0.5, GRID),
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_BG),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 4), ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    return [table, Spacer(1, 10)]


def build_images(images):
    """Capturas móviles en filas de tres, con su pie de figura."""
    flowables = []
    per_row = 3
    cell_width = 6.5 * inch / per_row
    max_w, max_h = cell_width - 0.2 * inch, 3.55 * inch
    for start in range(0, len(images), per_row):
        group = images[start:start + per_row]
        cells = []
        for caption, path in group:
            full = os.path.join(BASE, path)
            with PILImage.open(full) as img:
                w, h = img.size
            scale = min(max_w / w, max_h / h)
            title, _, rest = caption.partition('. ')
            cells.append([Image(full, width=w * scale, height=h * scale),
                          Paragraph(f'<b>{inline(title)}.</b> {inline(rest)}', styles['caption'])])
        while len(cells) < per_row:
            cells.append('')
        table = Table([cells], colWidths=[cell_width] * per_row)
        table.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('ALIGN', (0, 0), (-1, -1), 'CENTER')]))
        flowables += [table, Spacer(1, 12)]
    return flowables


def parse(markdown):
    markdown = re.sub(r'<!--.*?-->', '', markdown, flags=re.S)
    lines = markdown.splitlines()
    story, paragraph, i = [], [], 0
    in_references = False

    def flush():
        if paragraph:
            text = ' '.join(paragraph).strip()
            style = styles['ref'] if in_references and not text.startswith('Recuerde') else styles['body']
            story.append(Paragraph(inline(text), style))
            paragraph.clear()

    while i < len(lines):
        line = lines[i].rstrip()
        stripped = line.strip()
        if not stripped:
            flush(); i += 1; continue
        if stripped == '[[SALTO]]':
            flush(); story.append(PageBreak()); i += 1; continue
        if stripped.startswith('```'):
            flush()
            code = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith('```'):
                code.append(lines[i].rstrip()); i += 1
            i += 1
            block = Preformatted('\n'.join(code), styles['code'])
            box = Table([[block]], colWidths=[6.5 * inch])
            box.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f3f5f2')),
                ('BOX', (0, 0), (-1, -1), 0.5, GRID),
                ('LEFTPADDING', (0, 0), (-1, -1), 6), ('TOPPADDING', (0, 0), (-1, -1), 5),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
            ]))
            # El texto que presenta el bloque no debe quedar solo al final de una página.
            if story and isinstance(story[-1], Paragraph):
                story.append(KeepTogether([story.pop(), box]))
            else:
                story.append(box)
            story.append(Spacer(1, 10))
            continue
        heading_match = re.match(r'^(#{1,3})\s+(.*)$', stripped)
        if heading_match:
            flush()
            level = len(heading_match.group(1)) - 1
            title = heading_match.group(2)
            in_references = level == 0 and title == 'Referencias'
            story.append(heading(title, level))
            i += 1; continue
        if stripped.startswith('|'):
            flush()
            rows = []
            while i < len(lines) and lines[i].strip().startswith('|'):
                cells = [c.strip() for c in lines[i].strip().strip('|').split('|')]
                if not all(re.fullmatch(r':?-{2,}:?', c) for c in cells):
                    rows.append(cells)
                i += 1
            story += build_table(rows)
            continue
        if stripped.startswith('!['):
            flush()
            images = []
            while i < len(lines):
                match = re.match(r'^!\[(.*?)\]\((.*?)\)$', lines[i].strip())
                if not match:
                    break
                images.append((match.group(1), match.group(2))); i += 1
            story += build_images(images)
            continue
        if re.match(r'^(- |\d+\. )', stripped):
            flush()
            number = re.match(r'^(\d+)\. ', stripped)
            text = re.sub(r'^(- |\d+\. )', '', stripped)
            i += 1
            while i < len(lines) and lines[i].startswith('   ') and lines[i].strip() \
                    and not lines[i].strip().startswith('```'):
                text += ' ' + lines[i].strip(); i += 1
            bullet = f'{number.group(1)}.' if number else '•'
            story.append(Paragraph(inline(text), styles['bullet'], bulletText=bullet))
            continue
        paragraph.append(stripped)
        i += 1
    flush()
    return story


def cover():
    p = PORTADA
    items = [Spacer(1, 1.3 * inch),
             Paragraph(f'<b>{p["titulo"]}</b>', styles['cover_title']),
             Spacer(1, 6), Paragraph(p['subtitulo'], styles['cover']), Spacer(1, 0.9 * inch)]
    items += [Paragraph(name, styles['cover']) for name in p['integrantes']]
    items += [Spacer(1, 0.5 * inch)] + [Paragraph(line, styles['cover']) for line in p['institucion']]
    items += [Spacer(1, 0.5 * inch), Paragraph(f'Docente: {p["docente"]}', styles['cover']),
              Spacer(1, 0.5 * inch), Paragraph(p['fecha'], styles['cover']), PageBreak()]
    return items


def table_of_contents():
    toc = TableOfContents()
    toc.levelStyles = [styles['toc1'], styles['toc2']]
    toc.dotsMinLevel = 0
    return [Paragraph('<b>Tabla de contenido</b>', styles['h1']), toc, PageBreak()]


def page_number(canvas, doc):
    if doc.page == 1:
        return
    canvas.saveState()
    canvas.setFont(BODY, 11)
    canvas.drawRightString(LETTER[0] - inch, LETTER[1] - 0.6 * inch, str(doc.page))
    canvas.restoreState()


def main():
    with open(SOURCE, encoding='utf-8') as handle:
        markdown = handle.read()
    doc = Document(OUTPUT, pagesize=LETTER, leftMargin=inch, rightMargin=inch,
                   topMargin=inch, bottomMargin=inch,
                   title=PORTADA['titulo'], author=', '.join(PORTADA['integrantes']),
                   subject='Proyecto de Software – CanchApp')
    story = cover() + table_of_contents() + parse(markdown)
    doc.multiBuild(story, onFirstPage=page_number, onLaterPages=page_number)
    print(f'PDF generado: {OUTPUT}')


if __name__ == '__main__':
    sys.exit(main())
