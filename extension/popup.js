const byId = id => document.getElementById(id);
const pageSize = 6;
const columnPage = 32;
let tables = [];
let current = 0;
let messages;
let notice = 'loading';
let busy = false;
const t = key => messages[key].message;
const selected = () => tables[current];
const batch = () => byId('all').checked && !byId('batch').hidden;

async function translate(lang) {
  const response = await fetch(chrome.runtime.getURL('_locales/'+lang+'/messages.json'));
  messages = await response.json();
  document.documentElement.lang = lang;
  byId('language').value = lang;
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = t(el.dataset.text);
  for (const el of document.querySelectorAll('[data-label]')) {
    el.title = t(el.dataset.label);
    el.setAttribute('aria-label',el.title);
  }
  render();
}

function render() {
  byId('app').hidden = !!notice;
  byId('notice').hidden = !notice;
  if (notice) {
    byId('message').textContent = t(notice);
    byId('hint').textContent = notice==='restricted' ? t('normal') : notice==='empty' ? t('hint') : '';
    return;
  }
  byId('table').replaceChildren(...tables.map((item,i) => new Option(
    t('table')+' '+(i+1)+'  ·  '+item.grid.length+' × '+item.width+'   '+item.title,i)));
  byId('table').value = current;
  preview();
}

function toggleHeader(row,key,index,title) {
  const item = selected();
  const flags = item[key];
  const cell = document.createElement('th');
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = flags[index];
  input.addEventListener('change',()=>{
    flags[index] = input.checked;
    item.counts[key] += input.checked ? 1 : -1;
    update();
  });
  label.append(input,title);
  cell.append(label);
  row.append(cell);
}

function preview() {
  const item = selected();
  const grid = byId('grid');
  grid.replaceChildren();
  const header = grid.createTHead().insertRow();
  header.append(document.createElement('th'));
  const last = Math.min(item.left + columnPage, item.width);
  for (let c=item.left; c<last; c++) toggleHeader(header,'cols',c,columnName(c));
  byId('wide').hidden = item.width <= columnPage;
  byId('backCols').disabled = item.left === 0;
  byId('moreCols').disabled = last === item.width;
  byId('colRange').textContent = columnName(item.left)+' – '+columnName(last-1);
  const body = grid.createTBody();
  const end = Math.min(item.start+pageSize,item.grid.length);
  for (let r=item.start; r<end; r++) {
    const row = body.insertRow();
    toggleHeader(row,'rows',r,String(r+1));
    for (const value of item.grid[r].slice(item.left,last)) {
      const cell = row.insertCell();
      cell.title = value;
      cell.textContent = value;
    }
  }
  byId('range').textContent = (item.start+1)+'–'+end+' / '+item.grid.length;
  byId('prev').disabled = item.start===0;
  byId('next').disabled = end===item.grid.length;
  update();
}

function update() {
  const item = selected();
  const {rows,cols} = item.counts;
  for (const key of ['rows','cols']) {
    const full = item.counts[key] === item[key].length;
    byId(key).checked = full;
    byId(key).indeterminate = !full && item.counts[key] > 0;
  }
  byId('count').textContent = t('selected')+'   '+rows+' × '+cols;
  byId('reset').hidden = rows === item.rows.length && cols === item.cols.length;
  byId('status').textContent = '';
  byId('batch').hidden = tables.length<2 || byId('format').value!=='xlsx';
  byId('copy').disabled = busy || !rows || !cols;
  const canSave = batch() ? tables.some(table => table.counts.rows && table.counts.cols) : rows && cols;
  byId('save').disabled = busy || !canSave;
  for (const row of byId('grid').tBodies[0].rows) {
    for (const cell of row.querySelectorAll('td')) {
      cell.classList.toggle('off', !item.rows[item.start+row.sectionRowIndex] || !item.cols[item.left+cell.cellIndex-1]);
    }
  }
}

function selection(item = selected()) {
  const columns = item.cols.flatMap((keep,index) => keep ? [index] : []);
  if (!columns.length) return [];
  return item.grid.filter((_,r) => item.rows[r]).map(row => columns.map(c => row[c]));
}

function selectedSheets() {
  return tables.map(selection).filter(grid => grid.length);
}

async function scan() {
  byId('refresh').disabled = true;
  notice = 'loading';
  render();
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    const [response] = await chrome.scripting.executeScript({target:{tabId:tab.id},func:readTables});
    const result = response.result;
    if (!result) throw Error('scan');
    tables = result.tables || [];
    for (const item of tables) {
      item.start = 0;
      item.left = 0;
      item.counts = {rows:item.grid.length,cols:item.width};
      item.rows = Array(item.grid.length).fill(true);
      item.cols = Array(item.width).fill(true);
    }
    current = 0;
    byId('all').checked = false;
    notice = result.large ? 'tooBig' : tables.length ? '' : 'empty';
  } catch {
    notice = 'restricted';
  } finally {
    byId('refresh').disabled = false;
    render();
  }
}

function excelFile(grids) {
  return new Promise((resolve,reject) => {
    const worker = new Worker('excel-worker.js');
    worker.onmessage = ({data}) => {
      worker.terminate();
      if (data.error) reject(Error(data.error));
      else resolve(data.file);
    };
    worker.onerror = event => {
      worker.terminate();
      reject(Error(event.message));
    };
    worker.postMessage(grids);
  });
}

async function output(copy) {
  busy = true;
  byId('refresh').disabled = true;
  byId('app').inert = true;
  update();
  byId('status').textContent = '…';
  let status;
  try {
    if (copy) {
      await navigator.clipboard.writeText(formatGrid(selection(),'tsv'));
      status = 'copied';
    } else {
      const ext = byId('format').value;
      const multi = batch();
      const blob = ext==='xlsx'
        ? await excelFile(multi ? selectedSheets() : [selection()])
        : new Blob([formatGrid(selection(),ext)],{type:'text/plain;charset=utf-8'});
      const link = document.createElement('a');
      link.download = 'TableFlow-'+(multi ? 'all' : current+1)+'.'+ext;
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      status = 'saved';
    }
  } catch (error) {
    status = error.message==='limit' ? 'limit' : 'fail';
  } finally {
    busy = false;
    byId('refresh').disabled = false;
    byId('app').inert = false;
    if (!notice) update();
    byId('status').textContent = t(status);
  }
}

byId('language').onchange = event => {
  localStorage.setItem('language',event.target.value);
  translate(event.target.value);
};
byId('refresh').onclick = scan;
byId('table').onchange = event => {
  current = Number(event.target.value);
  byId('frame').scrollLeft = 0;
  preview();
};
for (const key of ['rows','cols']) {
  byId(key).onclick = () => {
    const flags = selected()[key];
    const enable = selected().counts[key] !== flags.length;
    flags.fill(enable);
    selected().counts[key] = enable ? flags.length : 0;
    preview();
  };
}
byId('reset').onclick = () => {
  selected().rows.fill(true);
  selected().cols.fill(true);
  selected().counts = {rows:selected().rows.length,cols:selected().cols.length};
  preview();
};
byId('prev').onclick = () => { selected().start -= pageSize; preview(); };
byId('next').onclick = () => { selected().start += pageSize; preview(); };
function moveColumns(direction) {
  selected().left += columnPage * direction;
  byId('frame').scrollLeft = 0;
  preview();
}
byId('backCols').onclick = () => moveColumns(-1);
byId('moreCols').onclick = () => moveColumns(1);
byId('format').onchange = update;
byId('all').onchange = update;
byId('copy').onclick = () => output(true);
byId('save').onclick = () => output(false);
translate(localStorage.getItem('language') || 'en').then(scan);
