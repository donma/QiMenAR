/** 年命人物管理：不參與奇門排盤，只作年干落宮參考。 */
import { useEffect, useState } from "react";
import type { LSData, Person } from "../../storage/storage";
import { BottomSheet } from "../ui";
import { PersonFields, emptyFields, type PersonFieldValues } from "./PersonFields";

export function PersonSheet(p: {
  open: boolean; onClose: () => void; ls: LSData; selectPerson: (id: string) => void; removePerson: (id: string) => void;
  addPerson: (name: string, birthDate: string, birthTime: string | null, sex: "male" | "female") => Person;
  editPerson: (id: string, name: string, birthDate: string, birthTime: string | null, sex: "male" | "female") => void;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [fields, setFields] = useState<PersonFieldValues>(emptyFields());
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (!p.open) { setFormOpen(false); setErr(null); } }, [p.open]);
  const submit = () => {
    if (!fields.name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) { setErr("請填寫名稱與國曆生日"); return; }
    p.addPerson(fields.name.trim(), fields.date, fields.time || null, fields.sex);
    setFormOpen(false);
  };
  return <BottomSheet open={p.open} onClose={p.onClose} title="年命人物" subtitle="選用・只用於年干落宮，不影響奇門時盤">
    {p.ls.persons.map((person) => <div className={`list-card ${person.id === p.ls.settings.currentPersonId ? "is-current" : ""}`} key={person.id}><button className="list-main" onClick={() => { p.selectPerson(person.id); p.onClose(); }}><div className="list-title">{person.name}{person.id === p.ls.settings.currentPersonId && <span className="current-dot">目前</span>}</div><div className="list-sub">{person.birthDate}{person.birthTime ? ` · ${person.birthTime}` : ""}</div></button><div className="list-actions"><button className="btn mini-btn danger" onClick={() => p.removePerson(person.id)}>刪除</button></div></div>)}
    {!formOpen ? <button className="btn primary wide" onClick={() => setFormOpen(true)}>＋ 新增人物</button> : <div className="form-card"><h3>新增人物</h3><PersonFields value={fields} onChange={setFields} /><p className="hint">出生年干只作落宮對照，不計算完整八字或喜用神。</p>{err && <div className="form-err">{err}</div>}<div className="btn-row"><button className="btn primary" onClick={submit}>建立</button><button className="btn" onClick={() => setFormOpen(false)}>取消</button></div></div>}
  </BottomSheet>;
}
