import * as mod from "an-array-of-french-words";
const list = mod.default ?? mod;
export const norm = (w) =>
  w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/[^a-z]/g, "");
let set;
export const dico = () => (set ??= new Set(list.map(norm)));
// lettres, espaces et tirets uniquement : pas de chiffres ni de symboles
export const isFormat = (w) => /^\p{L}[\p{L}\s-]*$/u.test(w) && norm(w).length >= 2;
