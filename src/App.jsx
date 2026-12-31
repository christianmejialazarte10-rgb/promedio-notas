import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2, Calculator } from "lucide-react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import logoImg from "./assets/logo.jpg";
import sistemasImg from "./assets/sistemas.jpg";

const STORAGE_KEY = "notasU_utepsa_v2";
const COLLECTION_NAME = "notasU_subjects";
const ALL_SEMESTERS = "Todos";
const NO_SEMESTER = "none";
const DEFAULT_SEMESTER = "1";

const SEMESTER_LABELS = {
  "1": "1er Sem",
  "2": "2do Sem",
  "3": "3er Sem",
  "4": "4to Sem",
  "5": "5to Sem",
  "6": "6to Sem",
  "7": "7mo Sem",
  "8": "8vo Sem",
  "9": "9no Sem",
  "10": "10mo Sem",
  [NO_SEMESTER]: "Sin semestre",
};
const SEMESTER_VALUES = Object.keys(SEMESTER_LABELS).filter(
  (v) => v !== NO_SEMESTER
);

const INPUT_CLASS =
  "min-w-0 bg-[#F6F2E8]/20 border border-[#D6C7B6]/35 rounded-xl text-[#F6F2E8] placeholder-[#F6F2E8]/60 backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-[#D6C7B6]/70";

const FIELD_LABELS = {
  name: "el nombre de la materia",
  grade: "la nota",
  semester: "el semestre",
};

function draftKey(id, field) {
  return `${id}:${field}`;
}

function getFieldValue(subj, field, drafts) {
  const key = draftKey(subj.id, field);
  return Object.prototype.hasOwnProperty.call(drafts, key)
    ? drafts[key]
    : (subj[field] ?? "");
}

function formatFieldValue(field, value) {
  if (field === "semester") return semesterLabel(value);
  return value === "" || value === null || value === undefined
    ? "(vacío)"
    : String(value);
}

function normalizeSemester(value) {
  if (value === NO_SEMESTER || value === "Sin semestre") return NO_SEMESTER;
  const n = Number(value);
  if (Number.isInteger(n) && n >= 1 && n <= 10) return String(n);
  return DEFAULT_SEMESTER;
}

function semesterLabel(value) {
  return SEMESTER_LABELS[normalizeSemester(value)] ?? "1er Sem";
}

function sortSubjects(list) {
  return [...list].sort((a, b) => {
    const cmp = String(a.name ?? "").localeCompare(String(b.name ?? ""), "es", {
      sensitivity: "base",
    });
    return cmp !== 0
      ? cmp
      : String(a.id ?? "").localeCompare(String(b.id ?? ""));
  });
}

function normalizeSubjects(list) {
  return sortSubjects(
    list.map((s) => ({ ...s, semester: normalizeSemester(s.semester) }))
  );
}

function serializeSubject(subject) {
  return {
    name: String(subject.name ?? ""),
    grade: subject.grade ?? "",
    semester: normalizeSemester(subject.semester),
    updatedAt: Date.now(),
  };
}

function readLocalSubjects() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : null;
  } catch {
    return null;
  }
}

function sameSubjects(a, b) {
  return (
    a.length === b.length &&
    a.every(
      (s, i) =>
        s.id === b[i].id &&
        String(s.name ?? "") === String(b[i].name ?? "") &&
        String(s.grade ?? "") === String(b[i].grade ?? "") &&
        normalizeSemester(s.semester) === normalizeSemester(b[i].semester)
    )
  );
}

function SemesterSelect({ value, onChange, onBlur, className = "", label }) {
  return (
    <select
      value={normalizeSemester(value)}
      onChange={onChange}
      onBlur={onBlur}
      aria-label={label}
      className={`${INPUT_CLASS} [color-scheme:dark] ${className}`}
    >
      {SEMESTER_VALUES.map((v) => (
        <option key={v} value={v} className="bg-[#3A0D16] text-[#F6F2E8]">
          {SEMESTER_LABELS[v]}
        </option>
      ))}
      <option value={NO_SEMESTER} className="bg-[#3A0D16] text-[#F6F2E8]">
        Sin semestre
      </option>
    </select>
  );
}

// Diagnóstico discreto: solo registra en consola si un asset falla en producción.
function handleImageError(event) {
  console.warn(
    "[notasU] No se pudo cargar la imagen institucional:",
    event.currentTarget.src
  );
}

const DEFAULT_SUBJECTS = [
  { id: crypto.randomUUID(), name: "Cálculo I", grade: 91, semester: "1" },
  {
    id: crypto.randomUUID(),
    name: "Programación II",
    grade: 98,
    semester: "2",
  },
];

function parseGrade(val) {
  if (val === "" || val === null || val === undefined) return 0;
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function formatTotalInt(num) {
  return String(Math.round(num));
}

function ConfirmDialog({ config, onConfirm, onCancel }) {
  const cancelRef = useRef(null);
  const cancelHandlerRef = useRef(onCancel);

  useEffect(() => {
    cancelHandlerRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    if (!config) return;
    cancelRef.current?.focus();
    function handleKeyDown(event) {
      if (event.key === "Escape") cancelHandlerRef.current();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [config]);

  if (!config) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-description"
        className="w-full max-w-sm rounded-2xl border border-[#D6C7B6]/40 bg-[#3A0D16] text-[#F6F2E8] shadow-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="space-y-2">
          <h2 id="confirm-title" className="text-lg font-bold text-[#F6F2E8]">
            {config.title}
          </h2>
          <p
            id="confirm-description"
            className="text-sm text-[#D6C7B6] leading-relaxed"
          >
            {config.message}
          </p>
          {config.details && (
            <p className="rounded-xl bg-[#4B121C]/80 border border-[#A73B46]/60 px-3 py-2 text-sm font-medium text-[#F6F2E8] break-words">
              {config.details}
            </p>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 sm:gap-3 pt-1">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="min-h-[44px] flex-1 sm:flex-none rounded-xl border border-[#D6C7B6]/40 bg-[#4B121C]/70 px-6 text-sm font-semibold text-[#D6C7B6] hover:bg-[#78222F] hover:text-[#F6F2E8] transition focus:outline-none focus:ring-2 focus:ring-[#D6C7B6]/70"
          >
            No
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] flex-1 sm:flex-none rounded-xl border border-[#D6C7B6]/70 px-6 text-sm font-semibold text-[#F6F2E8] shadow transition focus:outline-none focus:ring-2 focus:ring-[#D6C7B6]/70"
            style={{
              background: "linear-gradient(135deg, #A73B46 0%, #4B121C 100%)",
            }}
          >
            Sí
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [subjects, setSubjects] = useState(() =>
    normalizeSubjects(readLocalSubjects() ?? DEFAULT_SUBJECTS)
  );
  const subjectsRef = useRef(subjects);
  const [drafts, setDrafts] = useState({});
  const draftsRef = useRef(drafts);
  const [confirmation, setConfirmation] = useState(null);
  const [activeSemester, setActiveSemester] = useState(ALL_SEMESTERS);
  const [syncState, setSyncState] = useState("connecting");
  const initializedRef = useRef(false);

  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectGrade, setNewSubjectGrade] = useState("");
  const [newSubjectSemester, setNewSubjectSemester] = useState(DEFAULT_SEMESTER);

  useEffect(() => {
    subjectsRef.current = subjects;
  }, [subjects]);

  useEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);

  function replaceSubjects(next) {
    subjectsRef.current = next;
    setSubjects((prev) => (sameSubjects(prev, next) ? prev : next));
  }

  function openConfirm(config) {
    setConfirmation(config);
  }

  function closeConfirm() {
    setConfirmation(null);
  }

  function handleConfirm() {
    confirmation?.onConfirm?.();
    closeConfirm();
  }

  function handleCancel() {
    confirmation?.onCancel?.();
    closeConfirm();
  }

  function setDraft(id, field, value) {
    setDrafts((prev) => ({ ...prev, [draftKey(id, field)]: value }));
  }

  function clearDraft(id, field) {
    setDrafts((prev) => {
      if (!Object.prototype.hasOwnProperty.call(prev, draftKey(id, field))) {
        return prev;
      }
      const next = { ...prev };
      delete next[draftKey(id, field)];
      return next;
    });
  }

  // localStorage queda como respaldo/caché offline.
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(subjects));
  }, [subjects]);

  function reportSyncError(error) {
    console.warn("[notasU] Error de sincronización con Firestore:", error);
    setSyncState("offline");
  }

  function writeSubject(subject) {
    return setDoc(
      doc(db, COLLECTION_NAME, subject.id),
      serializeSubject(subject)
    ).catch(reportSyncError);
  }

  // Escucha en tiempo real de la colección compartida.
  useEffect(() => {
    let active = true;
    const unsubscribe = onSnapshot(
      collection(db, COLLECTION_NAME),
      (snapshot) => {
        if (!active) return;
        setSyncState("synced");
        const remote = normalizeSubjects(
          snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        );

        // Primera conexión con la colección vacía: siembra desde la caché local o los valores iniciales.
        if (remote.length === 0 && !initializedRef.current) {
          initializedRef.current = true;
          const local = readLocalSubjects();
          const seed = normalizeSubjects(
            local && local.length > 0 ? local : DEFAULT_SUBJECTS
          );
          replaceSubjects(seed);
          const batch = writeBatch(db);
          seed.forEach((s) =>
            batch.set(doc(db, COLLECTION_NAME, s.id), serializeSubject(s))
          );
          batch.commit().catch(reportSyncError);
          return;
        }

        initializedRef.current = true;
        replaceSubjects(remote);
      },
      (error) => {
        if (!active) return;
        initializedRef.current = true;
        reportSyncError(error);
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const availableSemesters = useMemo(() => {
    const set = new Set(subjects.map((s) => normalizeSemester(s.semester)));
    if (activeSemester !== ALL_SEMESTERS) set.add(activeSemester);
    const ordered = [...set]
      .filter((v) => v !== NO_SEMESTER)
      .sort((a, b) => Number(a) - Number(b));
    if (set.has(NO_SEMESTER)) ordered.push(NO_SEMESTER);
    return ordered;
  }, [subjects, activeSemester]);

  const visibleSubjects = useMemo(
    () =>
      activeSemester === ALL_SEMESTERS
        ? subjects
        : subjects.filter(
            (s) => normalizeSemester(s.semester) === activeSemester
          ),
    [subjects, activeSemester]
  );

  const totals = useMemo(() => {
    const count = visibleSubjects.length;
    const totalSum = visibleSubjects.reduce(
      (acc, s) => acc + parseGrade(s.grade),
      0
    );
    const overallAverage = count > 0 ? totalSum / count : 0;
    return { count, totalSum, overallAverage };
  }, [visibleSubjects]);

  function requestAddSubject(e) {
    e.preventDefault();
    const name = newSubjectName.trim();
    if (!name) return;
    const grade = newSubjectGrade;
    const semester = normalizeSemester(newSubjectSemester);

    openConfirm({
      title: "Agregar materia",
      message: "¿Desea agregar esta materia?",
      details: `Materia: ${name} · Nota: ${formatFieldValue("grade", grade)} · Semestre: ${semesterLabel(semester)}`,
      onConfirm: () => {
        const newSubject = {
          id: crypto.randomUUID(),
          name,
          grade,
          semester,
        };
        replaceSubjects(sortSubjects([...subjectsRef.current, newSubject]));
        setNewSubjectName("");
        setNewSubjectGrade("");
        writeSubject(newSubject);
      },
    });
  }

  function requestFieldConfirmation(subj, field, explicitValue) {
    const candidate = explicitValue ?? draftsRef.current[draftKey(subj.id, field)];
    const current =
      subjectsRef.current.find((s) => s.id === subj.id) ?? subj;
    const oldValue = current[field] ?? "";
    const newValue =
      field === "semester" ? normalizeSemester(candidate) : candidate;

    if (String(oldValue) === String(newValue)) {
      clearDraft(subj.id, field);
      return;
    }

    openConfirm({
      title: "Guardar cambios",
      message: `¿Desea guardar los cambios en ${FIELD_LABELS[field]} de "${current.name || "esta materia"}"?`,
      details: `Antes: ${formatFieldValue(field, oldValue)} → Ahora: ${formatFieldValue(field, newValue)}`,
      onConfirm: () => {
        const latest =
          subjectsRef.current.find((s) => s.id === subj.id) ?? current;
        const updated = { ...latest, [field]: newValue };
        replaceSubjects(
          sortSubjects(
            subjectsRef.current.map((s) => (s.id === subj.id ? updated : s))
          )
        );
        writeSubject(updated);
        clearDraft(subj.id, field);
      },
      onCancel: () => clearDraft(subj.id, field),
    });
  }

  function requestRemoveSubject(subj) {
    openConfirm({
      title: "Eliminar materia",
      message: `¿Desea eliminar "${subj.name || "esta materia"}"?`,
      details: `Nota: ${formatFieldValue("grade", subj.grade)} · Semestre: ${semesterLabel(subj.semester)}`,
      onConfirm: () => {
        replaceSubjects(subjectsRef.current.filter((s) => s.id !== subj.id));
        deleteDoc(doc(db, COLLECTION_NAME, subj.id)).catch(reportSyncError);
      },
    });
  }

  function textFieldProps(subj, field) {
    return {
      value: getFieldValue(subj, field, drafts),
      onChange: (event) => setDraft(subj.id, field, event.target.value),
      onBlur: () => requestFieldConfirmation(subj, field),
    };
  }

  function semesterFieldProps(subj) {
    return {
      value: normalizeSemester(getFieldValue(subj, "semester", drafts)),
      onChange: (event) => {
        setDraft(subj.id, "semester", event.target.value);
        requestFieldConfirmation(subj, "semester", event.target.value);
      },
    };
  }

  const totalIntDisplay = formatTotalInt(totals.totalSum);
  const hasFilter = activeSemester !== ALL_SEMESTERS;

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Marca de agua de fondo con sistemas.jpg */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden [mask-image:radial-gradient(circle_at_center,black_20%,transparent_70%)] sm:[mask-image:none]"
      >
        <img
          src={sistemasImg}
          alt=""
          onError={handleImageError}
          className="w-[min(72vw,540px)] h-[min(72vw,540px)] object-contain opacity-[0.04] blur-[0.5px] mix-blend-luminosity select-none sm:opacity-[0.07] sm:blur-none"
        />
      </div>

      <div className="relative z-10 p-3 sm:p-8 max-w-5xl mx-auto min-w-0 overflow-x-hidden space-y-3 sm:space-y-6">
        {/* Cabecera */}
        <header
          className="flex items-center gap-2.5 sm:gap-4 min-w-0 rounded-2xl p-3.5 sm:p-5 shadow-lg border border-[#A73B46]/60"
          style={{
            background: "linear-gradient(135deg, #78222F 0%, #3A0D16 100%)",
          }}
        >
          <img
            src={logoImg}
            alt="Logo institucional"
            onError={handleImageError}
            className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl object-cover border border-[#D6C7B6] bg-[#F6F2E8] shrink-0"
          />
          <h1 className="text-sm sm:text-2xl font-bold tracking-tight text-[#F6F2E8] leading-tight sm:leading-normal min-w-0">
            Notas de la Universidad
          </h1>
          <span
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#D6C7B6]/35 bg-[#4B121C]/60 px-2 sm:px-2.5 py-1 text-[10px] sm:text-xs font-medium text-[#D6C7B6] whitespace-nowrap"
            title="Estado de sincronización con Firebase Firestore"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                syncState === "synced"
                  ? "bg-emerald-300"
                  : syncState === "offline"
                    ? "bg-amber-300"
                    : "bg-[#D6C7B6]/70"
              }`}
            />
            {syncState === "synced"
              ? "Sincronizado"
              : syncState === "offline"
                ? "Sin conexión"
                : "Conectando..."}
          </span>
        </header>

        {/* Barra de filtros por semestre */}
        <section
          aria-label="Filtro por semestre"
          className="min-w-0 space-y-2"
        >
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar snap-x sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setActiveSemester(ALL_SEMESTERS)}
              className={`min-h-[40px] shrink-0 snap-start rounded-xl border px-3.5 text-sm whitespace-nowrap transition ${
                !hasFilter
                  ? "border-[#D6C7B6] bg-[#A73B46] text-[#F6F2E8] font-semibold"
                  : "border-[#A73B46]/60 bg-[#4B121C]/70 text-[#D6C7B6] hover:bg-[#78222F]"
              }`}
            >
              Todos
            </button>
            {availableSemesters.map((value) => {
              const isActive = activeSemester === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setActiveSemester(value)}
                  className={`min-h-[40px] shrink-0 snap-start rounded-xl border px-3.5 text-sm whitespace-nowrap transition ${
                    isActive
                      ? "border-[#D6C7B6] bg-[#A73B46] text-[#F6F2E8] font-semibold"
                      : "border-[#A73B46]/60 bg-[#4B121C]/70 text-[#D6C7B6] hover:bg-[#78222F]"
                  }`}
                >
                  {semesterLabel(value)}
                </button>
              );
            })}
          </div>

          {hasFilter && (
            <div className="flex items-center justify-between gap-2 px-1 text-xs text-[#D6C7B6]">
              <span>
                Filtro activo:{" "}
                <strong className="text-[#F6F2E8]">
                  {semesterLabel(activeSemester)}
                </strong>{" "}
                ({totals.count} {totals.count === 1 ? "materia" : "materias"})
              </span>
              <button
                type="button"
                onClick={() => setActiveSemester(ALL_SEMESTERS)}
                className="shrink-0 underline decoration-[#D6C7B6]/60 hover:text-[#F6F2E8] transition"
              >
                Ver todos
              </button>
            </div>
          )}
        </section>

        {/* Tarjetas de resumen (según el semestre filtrado) */}
        <section className="grid grid-cols-3 gap-2 sm:gap-4 min-w-0">
          <div className="min-w-0 bg-[#78222F]/75 border border-[#A73B46]/70 rounded-2xl p-2.5 sm:p-4 shadow-md text-center sm:text-left">
            <span className="text-[10px] sm:text-xs uppercase tracking-wider text-[#D6C7B6] font-semibold">
              <span className="sm:hidden">Materias</span>
              <span className="hidden sm:inline">Cantidad de materias</span>
            </span>
            <p className="text-xl sm:text-3xl font-bold text-[#F6F2E8] mt-0.5 sm:mt-1">
              {totals.count}
            </p>
          </div>

          <div className="min-w-0 bg-[#78222F]/75 border border-[#A73B46]/70 rounded-2xl p-2.5 sm:p-4 shadow-md text-center sm:text-left">
            <span className="text-[10px] sm:text-xs uppercase tracking-wider text-[#D6C7B6] font-semibold">
              <span className="sm:hidden">Suma</span>
              <span className="hidden sm:inline">Sumatoria total de notas</span>
            </span>
            <p className="text-xl sm:text-3xl font-bold text-[#F6F2E8] mt-0.5 sm:mt-1 tabular-nums">
              {totalIntDisplay}
            </p>
          </div>

          <div className="min-w-0 bg-[#78222F]/75 border border-[#A73B46]/70 rounded-2xl p-2.5 sm:p-4 shadow-md text-center sm:text-left">
            <span className="text-[10px] sm:text-xs uppercase tracking-wider text-[#D6C7B6] font-semibold">
              <span className="sm:hidden">Promedio</span>
              <span className="hidden sm:inline">Promedio general</span>
            </span>
            <p className="text-xl sm:text-3xl font-bold text-[#D6C7B6] mt-0.5 sm:mt-1 tabular-nums">
              {totals.overallAverage.toFixed(2)}
            </p>
          </div>
        </section>

        {/* Formulario rápido */}
        <form
          onSubmit={requestAddSubject}
          className="grid grid-cols-1 gap-2 min-w-0 sm:flex sm:flex-row sm:items-center sm:gap-3 bg-[#78222F]/65 border border-[#A73B46]/70 rounded-2xl p-3 sm:p-4 shadow-md"
        >
          <input
            type="text"
            value={newSubjectName}
            onChange={(e) => setNewSubjectName(e.target.value)}
            placeholder="Nombre de la materia"
            className={`${INPUT_CLASS} w-full sm:flex-1 min-h-[44px] sm:min-h-0 px-2.5 sm:px-3.5 py-2 sm:py-2.5 text-sm`}
          />
          <div className="grid grid-cols-2 gap-2 min-w-0 sm:contents">
            <input
              type="number"
              step="any"
              value={newSubjectGrade}
              onChange={(e) => setNewSubjectGrade(e.target.value)}
              placeholder="Nota"
              className={`${INPUT_CLASS} w-full sm:w-36 sm:shrink-0 min-h-[44px] sm:min-h-0 text-center sm:text-left px-2.5 sm:px-3.5 py-2 sm:py-2.5 text-sm`}
            />
            <SemesterSelect
              value={newSubjectSemester}
              onChange={(e) => setNewSubjectSemester(e.target.value)}
              label="Semestre de la nueva materia"
              className="w-full sm:w-40 sm:flex-none min-h-[44px] sm:min-h-0 px-2.5 sm:px-3 py-2 sm:py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 shrink-0 min-h-[44px] sm:min-h-0 w-full sm:w-auto text-[#F6F2E8] font-semibold text-xs sm:text-sm px-2.5 sm:px-5 py-2 sm:py-2.5 rounded-xl transition shadow"
            style={{
              background: "linear-gradient(135deg, #A73B46 0%, #4B121C 100%)",
            }}
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            Agregar
          </button>
        </form>

        {/* Lista en móvil */}
        <section className="sm:hidden min-w-0 bg-[#78222F]/65 border border-[#A73B46]/70 rounded-2xl shadow-lg overflow-hidden">
          {visibleSubjects.length === 0 ? (
            <p className="text-center p-6 text-[#D6C7B6] text-xs">
              {hasFilter
                ? `No hay materias en ${semesterLabel(activeSemester)}.`
                : "Agrega tu primera materia para calcular tu promedio."}
            </p>
          ) : (
            <ul className="divide-y divide-[#A73B46]/40">
              {visibleSubjects.map((subj) => (
                <li key={subj.id} className="flex items-start gap-2 p-3">
                  <div className="min-w-0 flex-1 space-y-2">
                    <input
                      type="text"
                      {...textFieldProps(subj, "name")}
                      aria-label="Nombre de la materia"
                      className={`${INPUT_CLASS} w-full min-h-[44px] px-2.5 py-2 text-sm font-medium`}
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="any"
                        {...textFieldProps(subj, "grade")}
                        aria-label="Nota"
                        className={`${INPUT_CLASS} w-20 shrink-0 min-h-[44px] px-2 py-2 text-center text-sm font-semibold tabular-nums`}
                      />
                      <SemesterSelect
                        {...semesterFieldProps(subj)}
                        label={`Semestre de ${subj.name ?? "materia"}`}
                        className="flex-1 min-h-[44px] px-2.5 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => requestRemoveSubject(subj)}
                    className="inline-flex items-center justify-center min-w-[40px] min-h-[44px] text-[#D6C7B6] hover:text-[#F6F2E8] rounded-xl hover:bg-[#4B121C]/60 transition"
                    title="Eliminar materia"
                    aria-label={`Eliminar ${subj.name ?? "materia"}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="bg-[#3A0D16] border-t border-[#A73B46]/60 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#F6F2E8]">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Calculator className="w-3.5 h-3.5 text-[#D6C7B6] shrink-0" />
                Total ({totals.count})
              </span>
              <span className="flex items-center gap-3 tabular-nums">
                <span>
                  Suma: <span className="font-bold">{totalIntDisplay}</span>
                </span>
                <span>
                  Promedio:{" "}
                  <span className="font-bold text-[#D6C7B6]">
                    {totals.overallAverage.toFixed(2)}
                  </span>
                </span>
              </span>
            </div>
          </div>
        </section>

        {/* Tabla en escritorio */}
        <section className="hidden sm:block min-w-0 bg-[#78222F]/65 border border-[#A73B46]/70 rounded-2xl shadow-lg overflow-hidden">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#3A0D16] text-[#F6F2E8] border-b border-[#A73B46]/60">
                <th className="text-left p-4 font-semibold">Materia</th>
                <th className="text-center p-4 font-semibold w-40">Nota</th>
                <th className="text-center p-4 font-semibold w-40">Semestre</th>
                <th className="p-4 w-16"></th>
              </tr>
            </thead>

            <tbody>
              {visibleSubjects.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="text-center p-8 text-[#D6C7B6] text-sm"
                  >
                    {hasFilter
                      ? `No hay materias en ${semesterLabel(activeSemester)}.`
                      : "Agrega tu primera materia para calcular tu promedio."}
                  </td>
                </tr>
              ) : (
                visibleSubjects.map((subj) => (
                  <tr
                    key={subj.id}
                    className="border-b border-[#A73B46]/40 hover:bg-[#4B121C]/50 transition"
                  >
                    <td className="p-3">
                      <input
                        type="text"
                        {...textFieldProps(subj, "name")}
                        aria-label="Nombre de la materia"
                        className={`${INPUT_CLASS} w-full px-3 py-2 font-medium`}
                      />
                    </td>

                    <td className="p-3 text-center">
                      <input
                        type="number"
                        step="any"
                        {...textFieldProps(subj, "grade")}
                        aria-label="Nota"
                        className={`${INPUT_CLASS} w-28 text-center px-3 py-2 font-semibold tabular-nums`}
                      />
                    </td>

                    <td className="p-3 text-center">
                      <SemesterSelect
                        {...semesterFieldProps(subj)}
                        label={`Semestre de ${subj.name ?? "materia"}`}
                        className="w-32 min-w-0 px-3 py-2 text-sm"
                      />
                    </td>

                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => requestRemoveSubject(subj)}
                        className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] text-[#D6C7B6] hover:text-[#F6F2E8] rounded-xl hover:bg-[#4B121C]/60 transition"
                        title="Eliminar materia"
                        aria-label={`Eliminar ${subj.name ?? "materia"}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            <tfoot>
              <tr className="bg-[#3A0D16] font-semibold border-t border-[#A73B46]/60">
                <td className="p-4 text-[#F6F2E8]">
                  <span className="inline-flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[#D6C7B6]" />
                    Sumatoria total ({totals.count} materias) / Promedio:{" "}
                    <span className="text-[#D6C7B6]">
                      {totals.overallAverage.toFixed(2)}
                    </span>
                    {hasFilter && (
                      <span className="text-xs font-medium text-[#D6C7B6]">
                        · {semesterLabel(activeSemester)}
                      </span>
                    )}
                  </span>
                </td>
                <td className="p-4 text-center text-[#F6F2E8] font-bold tabular-nums">
                  {totalIntDisplay}
                </td>
                <td></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </section>
      </div>

      <ConfirmDialog
        config={confirmation}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
    </div>
  );
}
