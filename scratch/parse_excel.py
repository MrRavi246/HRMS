import zipfile
import xml.etree.ElementTree as ET
import re
import json

def parse_ctc_excel():
    excel_path = '/Users/ravi/Desktop/Clients/Websites/HRMS copy/Employee CTC (1).xlsx'
    with zipfile.ZipFile(excel_path, 'r') as z:
        shared_strings = []
        if 'xl/sharedStrings.xml' in z.namelist():
            tree = ET.fromstring(z.read('xl/sharedStrings.xml'))
            for si in tree.findall('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}si'):
                texts = [node.text for node in si.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t') if node.text]
                shared_strings.append(''.join(texts))
                
        sheet_tree = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
        rows = []
        for row in sheet_tree.findall('.//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}row'):
            r_idx = int(row.attrib.get('r', 0))
            row_dict = {}
            for c in row.findall('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}c'):
                r_ref = c.attrib.get('r', '')
                col_letters = re.sub(r'[0-9]', '', r_ref)
                t = c.attrib.get('t')
                v = c.find('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}v')
                val = None
                if v is not None and v.text is not None:
                    val = v.text
                    if t == 's':
                        val = shared_strings[int(val)]
                row_dict[col_letters] = val
            if r_idx >= 4 and (row_dict.get('B') or row_dict.get('C')):
                rows.append({'row': r_idx, 'data': row_dict})
    return rows

if __name__ == '__main__':
    rows = parse_ctc_excel()
    print(json.dumps(rows))
