function columnName(index) {
  let label = '';
  for (let n=index+1; n>0; n=Math.floor((n-1)/26)) {
    label = String.fromCharCode(65+(n-1)%26) + label;
  }
  return label;
}

function numeric(value) {
  return /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value) && value.replace(/\D/g,'').length <= 15;
}

function safeText(value) {
  return /^[\s\u200b\ufeff]*[=+@\-＝＋－＠]/u.test(value) && !numeric(value) ? "'" + value : value;
}

function formatGrid(grid, format) {
  if (format === 'json') return JSON.stringify(grid, null, 2);
  if (format === 'md') {
    const lines = grid.map(row => '| ' + row.map(v => v.replace(/[\\|`*_<>[\]]/g, '\\$&')).join(' | ') + ' |');
    lines.splice(1, 0, '| ' + grid[0].map(()=>'---').join(' | ') + ' |');
    return lines.join('\n');
  }
  if (format === 'csv') {
    return '\ufeff' + grid.map(row => row.map(v => '"' + safeText(v).replaceAll('"','""') + '"').join(',')).join('\r\n');
  }
  return grid.map(row => row.map(safeText).join('\t')).join('\r\n');
}

function xmlText(value) {
  return value.replace(/_x[\da-f]{4}_/gi, match => '_x005F_' + match.slice(1))
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

async function workbook(grids) {
  const zip = new JSZip();
  const base = 'http://schemas.openxmlformats.org/';
  const docRel = base+'officeDocument/2006/relationships';
  const sheetNS = base+'spreadsheetml/2006/main';
  const packageNS = base+'package/2006/';
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const rels = content => '<Relationships xmlns="'+packageNS+'relationships">'+content+'</Relationships>';
  const relation = (id,kind,path) => '<Relationship Id="rId'+id+'" Type="'+docRel+'/'+kind+'" Target="'+path+'"/>';
  zip.file('_rels/.rels',rels(relation(1,'officeDocument','xl/workbook.xml')));
  const sheets = [], links = [], types = [];
  grids.forEach((grid,index) => {
    const id = index+1;
    const path = 'worksheets/sheet'+id+'.xml';
    if (grid.length>1048576 || grid[0].length>16384) throw Error('limit');
    sheets.push('<sheet name="Table '+id+'" sheetId="'+id+'" r:id="rId'+id+'"/>');
    links.push(relation(id,'worksheet',path));
    types.push('<Override PartName="/xl/'+path+'" ContentType="'+type+'worksheet+xml"/>');
    const widths = grid[0].map(()=>12);
    const rows = grid.map((row,r) => {
      const cells = row.map((v,c) => {
        if (v.length>32767) throw Error('limit');
        widths[c] = Math.min(56,Math.max(widths[c],v.replace(/[^\x00-\x7f]/g,'xx').length+2));
        const tag = '<c r="'+columnName(c)+(r+1)+'"';
        if (numeric(v)) return tag+'><v>'+v+'</v></c>';
        return tag+' t="inlineStr"><is><t xml:space="preserve">'+xmlText(v)+'</t></is></c>';
      });
      return '<row r="'+(r+1)+'">'+cells.join('')+'</row>';
    });
    const columns = widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>');
    zip.file('xl/'+path, '<worksheet xmlns="'+sheetNS+'"><cols>'+columns.join('')+'</cols><sheetData>'+rows.join('')+'</sheetData></worksheet>');
  });
  zip.file('xl/_rels/workbook.xml.rels',rels(links.join('')));
  zip.file('xl/workbook.xml','<workbook xmlns="'+sheetNS+'" xmlns:r="'+docRel+'"><sheets>'+sheets.join('')+'</sheets></workbook>');
  zip.file('[Content_Types].xml','<Types xmlns="'+packageNS+'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+type+'sheet.main+xml"/>'+types.join('')+'</Types>');
  return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:type+'sheet'});
}
