
const sqlite3=require('sqlite3').verbose();
const path=require('path'); const fs=require('fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname,'..','data');
if(!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR,{recursive:true});
const DB_FILE = path.join(DATA_DIR,'data.db');
const db = new sqlite3.Database(DB_FILE);

const run=(s,p=[])=>new Promise((res,rej)=>db.run(s,p,function(e){e?rej(e):res(this)}));
const get=(s,p=[])=>new Promise((res,rej)=>db.get(s,p,(e,r)=>e?rej(e):res(r)));
const all=(s,p=[])=>new Promise((res,rej)=>db.all(s,p,(e,r)=>e?rej(e):res(r)));

async function dbInit(){
  await run(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE, password_hash TEXT, role TEXT DEFAULT 'staff', active INTEGER DEFAULT 1)`);
  await run(`CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT)`);
  await run(`CREATE TABLE IF NOT EXISTS contracts_temp(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_no TEXT, employee_name TEXT, job_title TEXT, client_name TEXT, third_party_name TEXT,
    date_to TEXT, terms TEXT, lang TEXT DEFAULT 'ar',
    sig_first_party TEXT, sig_second_party TEXT, sig_employee TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`);
  await run(`CREATE TABLE IF NOT EXISTS contracts_perm(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_no TEXT,
    sponsor_name TEXT, sponsor_phone TEXT, nationality TEXT, address TEXT, sponsor_idno TEXT,
    employee_name TEXT, employee_nationality TEXT, employee_phone TEXT,
    sponsor_passport TEXT, sponsor_id_doc TEXT, employee_passport TEXT, employee_residence TEXT,
    amount REAL DEFAULT 0, warranty INTEGER DEFAULT 0, warranty_days INTEGER DEFAULT 0,
    date_to TEXT, terms TEXT, lang TEXT DEFAULT 'ar',
    sig_first_party TEXT, sig_sponsor TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`);
  await run(`CREATE TABLE IF NOT EXISTS contracts_trial(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_no TEXT, sponsor_name TEXT, sponsor_nationality TEXT, sponsor_phone TEXT,
    worker_name TEXT, worker_nationality TEXT, worker_passport TEXT,
    date_to TEXT, terms TEXT, lang TEXT DEFAULT 'ar',
    sig_sponsor TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`);
  await run(`CREATE TABLE IF NOT EXISTS payments(
    id INTEGER PRIMARY KEY AUTOINCREMENT, contract_no TEXT, method TEXT, amount REAL, note TEXT, date TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS contracts_all(
    id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, contract_no TEXT, name TEXT, date_to TEXT, created_at TEXT
  )`);
}
module.exports={dbInit,db,run,get,all,DATA_DIR};
