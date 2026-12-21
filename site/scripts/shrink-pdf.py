"""Shrink the portfolio PDF: Chromium flattens mockups with transparency, rotation or shadows
into lossless 300 dpi images. This caps every large image at MAX_W px wide and stores the colour as JPEG
(the transparency mask stays lossless, at the same size).

Usage: python3 scripts/shrink-pdf.py public/Tosin_Lasisi_Portfolio.pdf   (needs: pip install pikepdf pillow)
"""
import io, sys, zlib
import pikepdf
from pikepdf import Name, PdfImage
from PIL import Image

MAX_W, QUALITY, MIN_PIXELS = 1100, 78, 200_000

def shrink(path):
    pdf = pikepdf.open(path, allow_overwriting_input=True)
    masks = {o.SMask.objgen for o in pdf.objects if isinstance(o, pikepdf.Stream) and o.get('/Subtype') == Name.Image and '/SMask' in o}
    done = 0
    for xobj in list(pdf.objects):
        if not isinstance(xobj, pikepdf.Stream) or xobj.get('/Subtype') != Name.Image or xobj.objgen in masks:
            continue
        if True:
            if xobj.get('/Filter') not in (Name.FlateDecode, Name.DCTDecode) or xobj.get('/BitsPerComponent') != 8:
                continue
            w, h = int(xobj.Width), int(xobj.Height)
            if w * h < MIN_PIXELS or (xobj.get('/Filter') == Name.DCTDecode and w <= MAX_W):
                continue
            try:
                img = PdfImage(xobj).as_pil_image()
            except Exception:
                continue
            if img.mode == 'RGBA':   # pikepdf folds the mask in; the mask object is handled below
                img = img.convert('RGB')
            if img.mode not in ('RGB', 'L'):
                continue
            nw = min(w, MAX_W); nh = round(h * nw / w)
            if (nw, nh) != (w, h):
                img = img.resize((nw, nh), Image.LANCZOS)
            buf = io.BytesIO(); img.save(buf, 'JPEG', quality=QUALITY, optimize=True)
            xobj.write(buf.getvalue(), filter=Name.DCTDecode)
            xobj.Width, xobj.Height = nw, nh
            xobj.ColorSpace = Name.DeviceRGB if img.mode == 'RGB' else Name.DeviceGray
            for k in ('/DecodeParms', '/Decode'):
                if k in xobj: del xobj[k]
            mask = xobj.get('/SMask')
            if mask is not None and (nw, nh) != (int(mask.Width), int(mask.Height)):
                m = PdfImage(mask).as_pil_image().convert('L').resize((nw, nh), Image.LANCZOS)
                mask.write(zlib.compress(m.tobytes(), 9), filter=Name.FlateDecode)
                mask.Width, mask.Height = nw, nh
                if '/DecodeParms' in mask: del mask['/DecodeParms']
            done += 1
    pdf.remove_unreferenced_resources()
    pdf.save(path, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    print(f'Compressed {done} images')

if __name__ == '__main__':
    shrink(sys.argv[1])
