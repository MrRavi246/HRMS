import { j as e } from "./query-BUaLu7V8.js";
import { r as n } from "./vendor-Bgx1Y20f.js";
import {
  u as ye,
  M as F,
  g as ve,
  b as Ne,
  e as B,
  c as re,
} from "./index-C2bREkv3.js";
import { M as S } from "./MetricCard-DMA7hUVL.js";
import { C as ae } from "./Card-7uYXi01b.js";
import { B as G } from "./Button-NHbzLn7q.js";
import { B as se } from "./Badge-D2pTHd_S.js";
import { M as Ce } from "./ManageUserRoleModal-BEG0KawE.js";
import { R as Ae } from "./ResetPasswordModal-DAMb038O.js";
import {
  G as Te,
  a7 as le,
  U as ne,
  c as Se,
  a as oe,
  ah as Ee,
  n as Me,
  X as Re,
  az as $e,
  aA as _e,
  aB as ze,
  A as Pe,
  ao as De,
  C as Le,
  N as Ie,
  K as V,
  a4 as ie,
  D as Q,
  aC as de,
  O as g,
  y as Oe,
  J as Ue,
  d as He,
  E as Fe,
} from "./icons-BGp99mzt.js";
import "./socket-C040XL7Y.js";
import "./state-B8MFFT3Q.js";
import "./MasterModal-CH-aks-F.js";
import "./utils-DfFUgZUs.js";
import "./charts-CAKvI4EF.js";
function ce(a) {
  if (!a) return "Active";
  try {
    const r = new Date(a);
    return isNaN(r.getTime())
      ? a
      : r.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  } catch {
    return a;
  }
}
function K(a) {
  return a
    ? a
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (r) => r.toUpperCase())
    : "General";
}
function xe(a) {
  const r = (a || "").toUpperCase();
  return r.includes("MANAGEMENT") ||
    r.includes("DIRECTOR") ||
    r.includes("EXEC")
    ? {
        bg: "bg-purple-50 dark:bg-purple-950/30",
        text: "text-purple-700 dark:text-purple-300",
        border: "border-purple-200 dark:border-purple-800/60",
        dot: "bg-purple-500",
        banner:
          "from-purple-500/10 via-slate-50 to-white dark:from-purple-950/20 dark:via-transparent dark:to-transparent",
      }
    : r.includes("SALES") || r.includes("MARKETING")
      ? {
          bg: "bg-amber-50 dark:bg-amber-950/30",
          text: "text-amber-700 dark:text-amber-300",
          border: "border-amber-200 dark:border-amber-800/60",
          dot: "bg-amber-500",
          banner:
            "from-amber-500/10 via-slate-50 to-white dark:from-amber-950/20 dark:via-transparent dark:to-transparent",
        }
      : r.includes("PROD") || r.includes("PLANT") || r.includes("OPERATION")
        ? {
            bg: "bg-emerald-50 dark:bg-emerald-950/30",
            text: "text-emerald-700 dark:text-emerald-300",
            border: "border-emerald-200 dark:border-emerald-800/60",
            dot: "bg-emerald-500",
            banner:
              "from-emerald-500/10 via-slate-50 to-white dark:from-emerald-950/20 dark:via-transparent dark:to-transparent",
          }
        : r.includes("IT") ||
            r.includes("TECH") ||
            r.includes("DEV") ||
            r.includes("SUPPORT")
          ? {
              bg: "bg-sky-50 dark:bg-sky-950/30",
              text: "text-sky-700 dark:text-sky-300",
              border: "border-sky-200 dark:border-sky-800/60",
              dot: "bg-sky-500",
              banner:
                "from-sky-500/10 via-slate-50 to-white dark:from-sky-950/20 dark:via-transparent dark:to-transparent",
            }
          : r.includes("FINANCE") || r.includes("ACCOUNT")
            ? {
                bg: "bg-teal-50 dark:bg-teal-950/30",
                text: "text-teal-700 dark:text-teal-300",
                border: "border-teal-200 dark:border-teal-800/60",
                dot: "bg-teal-500",
                banner:
                  "from-teal-500/10 via-slate-50 to-white dark:from-teal-950/20 dark:via-transparent dark:to-transparent",
              }
            : r.includes("HR") || r.includes("HUMAN")
              ? {
                  bg: "bg-rose-50 dark:bg-rose-950/30",
                  text: "text-rose-700 dark:text-rose-300",
                  border: "border-rose-200 dark:border-rose-800/60",
                  dot: "bg-rose-500",
                  banner:
                    "from-rose-500/10 via-slate-50 to-white dark:from-rose-950/20 dark:via-transparent dark:to-transparent",
                }
              : {
                  bg: "bg-slate-100 dark:bg-white/5",
                  text: "text-slate-700 dark:text-slate-300",
                  border: "border-slate-200 dark:border-white/10",
                  dot: "bg-slate-400",
                  banner:
                    "from-slate-500/10 via-slate-50 to-white dark:from-white/5 dark:via-transparent dark:to-transparent",
                };
}
const nt = () => {
  const {
      currentUser: a,
      activeRole: r,
      leaveRequests: me,
      approveLeaveRequest: he,
      rejectLeaveRequest: Be,
      openRejectLeaveModal: be,
      attendanceRecords: pe,
      candidates: Ge,
      setActiveTab: E,
      setModalState: v,
      showToast: N,
      viewEmployeeDetail: J,
      openExitEmployeeModal: W,
    } = ye(),
    [M, b] = n.useState("directory"),
    [o, p] = n.useState(F),
    [X, Y] = n.useState(!1),
    [f, R] = n.useState(""),
    [h, $] = n.useState("all"),
    [c, u] = n.useState("all"),
    [_, Z] = n.useState("grid"),
    [ue, z] = n.useState(null),
    [ge, P] = n.useState(!1),
    [q, D] = n.useState(null),
    [i, C] = n.useState(
      r === "department_manager"
        ? "my_team"
        : r === "employee"
          ? "my_colleagues"
          : "all",
    ),
    k = async () => {
      Y(!0);
      try {
        const t = await B.getEmployees({
          department: h !== "all" ? h : void 0,
          status: c !== "all" ? c : void 0,
          search: f || void 0,
        });
        t.success && Array.isArray(t.data) && t.data.length > 0
          ? p(t.data)
          : p(F);
      } catch (t) {
        (console.warn(
          "Backend API error or offline, fallback to master employee dataset",
          t,
        ),
          p(F));
      } finally {
        Y(!1);
      }
    };
  n.useEffect(() => {
    k();
  }, [h, c]);
  const fe = (t) => {
      (t.preventDefault(), k());
    },
    A = me.filter(
      (t) =>
        t.status === "pending_manager" ||
        t.status === "pending_hr" ||
        t.status === "pending",
    ),
    L = n.useMemo(() => {
      const t = Array.from(
          new Set(
            (o || [])
              .map((s) => (s.department || "").trim())
              .filter((s) => s.length > 0),
          ),
        ).sort(),
        d = [
          "ACCOUNT",
          "DISPATCH",
          "HR _ADMIN",
          "IT",
          "MANAGEMENT",
          "NPD",
          "PRODUCTION",
          "PURCHASE",
          "QC_QA",
          "SALES_MARKETING",
          "STORE",
        ];
      return ["all", ...(t.length > 0 ? t : d)];
    }, [o]),
    j = ve(o, a),
    w = Ne(o, a, !0),
    x = n.useMemo(
      () =>
        r === "department_manager" && i === "my_team"
          ? j
          : r === "employee" && i === "my_colleagues"
            ? w
            : o,
      [r, i, o, j, w],
    ),
    T = x.filter((t) => {
      const d = h === "all" || t.department === h,
        s = c === "all" || t.status === c,
        l = f.toLowerCase().trim(),
        m =
          !l ||
          t.name.toLowerCase().includes(l) ||
          t.employee_code.toLowerCase().includes(l) ||
          t.designation.toLowerCase().includes(l) ||
          t.department.toLowerCase().includes(l) ||
          t.email.toLowerCase().includes(l) ||
          t.branch.toLowerCase().includes(l);
      return d && s && m;
    }),
    ee =
      pe.filter((t) => t.status === "present").length ||
      Math.round((x.length || 107) * 0.95),
    I = x.length || 107,
    ke = Math.round((ee / Math.max(I, 1)) * 100),
    je = L.filter((t) => t !== "all").length,
    we = x.filter((t) => (t.status || "active") === "active").length,
    O = Math.round((we / Math.max(x.length, 1)) * 100),
    U = n.useMemo(
      () =>
        new Set((o || []).map((t) => (t.branch || "").trim()).filter(Boolean))
          .size,
      [o],
    ),
    te = n.useMemo(
      () =>
        r === "super_admin" || r === "hr_manager"
          ? {
              title: "Enterprise Workforce & HR Operations",
              badge: `${o.length} Active Employees`,
              subtitle:
                "Centralized directory, company departments, live attendance tracking, and HR approvals",
            }
          : r === "department_manager"
            ? {
                title:
                  i === "my_team"
                    ? `${a.department || "Department"} Squad Roster`
                    : "Enterprise Staff Directory",
                badge:
                  i === "my_team"
                    ? `${j.length} Direct Reports`
                    : `${o.length} Personnel`,
                subtitle:
                  i === "my_team"
                    ? `Direct reports and employees managed under ${a.name} in ${a.department || "department"}`
                    : "Company-wide staff directory and contact details",
              }
            : {
                title:
                  i === "my_colleagues"
                    ? "My Department Colleagues"
                    : "Company Colleagues & Directory",
                badge:
                  i === "my_colleagues"
                    ? `${w.length} Teammates`
                    : `${o.length} Personnel`,
                subtitle:
                  i === "my_colleagues"
                    ? `Teammates in ${a.department || "your department"} • View colleagues, desk contacts, and roles`
                    : "Company contacts and peer directory across all branches",
              },
      [r, i, o.length, j.length, w.length, a],
    );
  return e.jsxs("div", {
    className: "space-y-6 max-w-[1500px] mx-auto pb-10",
    children: [
      e.jsxs("div", {
        className:
          "flex flex-col sm:flex-row sm:items-center justify-between gap-4",
        children: [
          e.jsx("div", {
            children: e.jsxs("div", {
              className: "flex items-center gap-2",
              children: [
                e.jsx("h2", {
                  className:
                    "text-xl sm:text-2xl font-black text-primaryText tracking-tight",
                  children: te.title,
                }),
                e.jsx("span", {
                  className:
                    "text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase",
                  style: {
                    backgroundColor: "var(--accent)",
                    color: "var(--accent-fg)",
                  },
                  children: te.badge,
                }),
              ],
            }),
          }),
          e.jsx("div", {
            className:
              "flex items-center gap-1 p-1 bg-slate-100 dark:bg-[var(--surface-1)] rounded-2xl max-w-full overflow-x-auto no-scrollbar touch-pan-x scroll-smooth",
            children:
              r === "department_manager"
                ? e.jsxs(e.Fragment, {
                    children: [
                      e.jsxs("button", {
                        onClick: () => {
                          (C("my_team"), b("directory"));
                        },
                        className: `px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${i === "my_team" ? "bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs" : "text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white"}`,
                        children: ["My Department Team (", j.length, ")"],
                      }),
                      e.jsxs("button", {
                        onClick: () => {
                          (C("all"), b("directory"));
                        },
                        className: `px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${i === "all" ? "bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs" : "text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white"}`,
                        children: ["All Company (", o.length, ")"],
                      }),
                    ],
                  })
                : r === "employee"
                  ? e.jsxs(e.Fragment, {
                      children: [
                        e.jsxs("button", {
                          onClick: () => {
                            (C("my_colleagues"), b("directory"));
                          },
                          className: `px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${i === "my_colleagues" ? "bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs" : "text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white"}`,
                          children: ["My Department (", w.length, ")"],
                        }),
                        e.jsxs("button", {
                          onClick: () => {
                            (C("all"), b("directory"));
                          },
                          className: `px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${i === "all" ? "bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs" : "text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white"}`,
                          children: ["All Colleagues (", o.length, ")"],
                        }),
                      ],
                    })
                  : e.jsxs(e.Fragment, {
                      children: [
                        e.jsx("button", {
                          onClick: () => b("directory"),
                          className: `px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${M === "directory" ? "bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs" : "text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white"}`,
                          children: "All Employees Directory",
                        }),
                        e.jsx("button", {
                          onClick: () => b("overview"),
                          className: `px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${M === "overview" ? "bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs" : "text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white"}`,
                          children: "Operations & Approvals",
                        }),
                        e.jsxs("button", {
                          onClick: () => E("hierarchy"),
                          className:
                            "px-4 py-2 rounded-xl text-xs font-bold transition-all text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer tap-spring",
                          title: "View full organization hierarchy tree",
                          children: [
                            e.jsx(Te, {
                              className: "w-3.5 h-3.5 text-[#65A30D]",
                            }),
                            e.jsx("span", { children: "Hierarchy Tree ↗" }),
                          ],
                        }),
                        (r === "super_admin" || r === "hr_manager") &&
                          e.jsxs("button", {
                            onClick: () =>
                              v((t) => ({ ...t, addEmployee: !0 })),
                            className:
                              "px-3.5 py-2 rounded-xl text-xs font-black bg-[#111214] text-[#A3E635] hover:bg-slate-800 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 whitespace-nowrap shrink-0",
                            title:
                              "Add employee via UI form or bulk Excel upload",
                            children: [
                              e.jsx(le, { className: "w-3.5 h-3.5" }),
                              e.jsx("span", { children: "Add Employee" }),
                            ],
                          }),
                      ],
                    }),
          }),
        ],
      }),
      e.jsxs("div", {
        className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4",
        children: [
          e.jsx(S, {
            title: "Total Workforce",
            value: `${I} Staff`,
            subtitle: `${O}% active contracts`,
            icon: ne,
            trend: { value: `${O}%`, isPositive: O >= 90 },
            accentColor: "brand",
          }),
          e.jsx(S, {
            title: "Present Today",
            value: `${ee} / ${I}`,
            subtitle: `${ke}% attendance rate`,
            icon: Se,
            badge: "Verified",
            accentColor: "brand",
          }),
          e.jsx(S, {
            title: "Pending Approvals",
            value: `${A.length} Requests`,
            subtitle: "Leave & Regularizations",
            icon: oe,
            accentColor: "amber",
          }),
          e.jsx(S, {
            title: "Active Departments",
            value: `${je} Units`,
            subtitle:
              U > 0
                ? `Across ${U} ${U === 1 ? "branch" : "branches"}`
                : "HQ & Regional Branches",
            icon: Ee,
            accentColor: "purple",
          }),
        ],
      }),
      M === "directory"
        ? e.jsxs("div", {
            className: "space-y-5",
            children: [
              e.jsxs("div", {
                className:
                  "bg-white dark:bg-[#15171C] p-4 rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-xs space-y-3.5",
                children: [
                  e.jsxs("div", {
                    className:
                      "flex flex-col lg:flex-row lg:items-center justify-between gap-3",
                    children: [
                      e.jsxs("form", {
                        onSubmit: fe,
                        className: "flex-1 relative",
                        children: [
                          e.jsx(Me, {
                            className:
                              "w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2",
                          }),
                          e.jsx("input", {
                            type: "text",
                            value: f,
                            onChange: (t) => R(t.target.value),
                            placeholder:
                              "Search staff by name, code (e.g. 12, 10003), department or designation...",
                            className:
                              "w-full bg-slate-50 dark:bg-white/5 text-xs pl-10 pr-9 py-2.5 rounded-2xl border border-slate-200 dark:border-white/10 text-primaryText focus:bg-white dark:focus:bg-white/10 focus:border-[#111214] dark:focus:border-lime-400 outline-none font-medium transition-all",
                          }),
                          f &&
                            e.jsx("button", {
                              type: "button",
                              onClick: () => R(""),
                              className:
                                "absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white p-0.5",
                              title: "Clear search",
                              children: e.jsx(Re, { className: "w-3.5 h-3.5" }),
                            }),
                        ],
                      }),
                      e.jsxs("div", {
                        className:
                          "flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0",
                        children: [
                          e.jsxs("select", {
                            value: h,
                            onChange: (t) => $(t.target.value),
                            className:
                              "bg-slate-50 dark:bg-white/5 text-xs py-2.5 px-3 rounded-2xl border border-slate-200 dark:border-white/10 text-primaryText font-semibold outline-none cursor-pointer",
                            children: [
                              e.jsxs("option", {
                                value: "all",
                                children: [
                                  "All Departments (",
                                  L.length - 1,
                                  ")",
                                ],
                              }),
                              L.filter((t) => t !== "all").map((t) =>
                                e.jsx(
                                  "option",
                                  { value: t, children: K(t) },
                                  t,
                                ),
                              ),
                            ],
                          }),
                          e.jsxs("select", {
                            value: c,
                            onChange: (t) => u(t.target.value),
                            className:
                              "bg-slate-50 dark:bg-white/5 text-xs py-2.5 px-3 rounded-2xl border border-slate-200 dark:border-white/10 text-primaryText font-semibold outline-none cursor-pointer",
                            children: [
                              e.jsx("option", {
                                value: "all",
                                children: "All Statuses",
                              }),
                              e.jsx("option", {
                                value: "active",
                                children: "Active Only",
                              }),
                              e.jsx("option", {
                                value: "resigned",
                                children: "Resigned (Exited)",
                              }),
                              e.jsx("option", {
                                value: "terminated",
                                children: "Terminated (Exited)",
                              }),
                              e.jsx("option", {
                                value: "probation",
                                children: "Probation",
                              }),
                            ],
                          }),
                          e.jsxs("div", {
                            className:
                              "flex items-center p-1 bg-slate-100 dark:bg-white/5 rounded-2xl border border-slate-200/80 dark:border-white/10 shrink-0",
                            children: [
                              e.jsx("button", {
                                type: "button",
                                onClick: () => Z("grid"),
                                className: `p-1.5 rounded-xl transition-all cursor-pointer ${_ === "grid" ? "bg-white dark:bg-slate-800 text-[#111214] dark:text-white shadow-xs" : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"}`,
                                title: "Grid Card View",
                                children: e.jsx($e, { className: "w-4 h-4" }),
                              }),
                              e.jsx("button", {
                                type: "button",
                                onClick: () => Z("table"),
                                className: `p-1.5 rounded-xl transition-all cursor-pointer ${_ === "table" ? "bg-white dark:bg-slate-800 text-[#111214] dark:text-white shadow-xs" : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"}`,
                                title: "Data Table View",
                                children: e.jsx(_e, { className: "w-4 h-4" }),
                              }),
                            ],
                          }),
                          e.jsxs(G, {
                            variant: "outline",
                            size: "sm",
                            onClick: k,
                            className: "text-xs shrink-0 rounded-2xl",
                            children: [
                              e.jsx(ze, {
                                className: `w-3.5 h-3.5 mr-1 ${X ? "animate-spin" : ""}`,
                              }),
                              " Refresh",
                            ],
                          }),
                          (r === "super_admin" || r === "hr_manager") &&
                            e.jsxs("button", {
                              onClick: () =>
                                v((t) => ({ ...t, addEmployee: !0 })),
                              className:
                                "py-2.5 px-3.5 rounded-2xl bg-[#111214] hover:bg-slate-800 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] shrink-0 cursor-pointer",
                              title:
                                "Add employee via UI form or bulk Excel upload",
                              children: [
                                e.jsx(le, {
                                  className: "w-3.5 h-3.5 text-[#A3E635]",
                                }),
                                e.jsx("span", { children: "Add Employee" }),
                              ],
                            }),
                        ],
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    className:
                      "pt-2 border-t border-slate-100 dark:border-white/5 flex flex-wrap items-center justify-between gap-2.5 text-xs",
                    children: [
                      e.jsxs("div", {
                        className:
                          "flex flex-wrap items-center gap-1.5 overflow-x-auto",
                        children: [
                          e.jsxs("button", {
                            type: "button",
                            onClick: () => {
                              (u("all"), $("all"));
                            },
                            className: `px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${c === "all" && h === "all" ? "bg-[#111214] text-white dark:bg-white dark:text-[#111214] shadow-xs" : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200"}`,
                            children: ["All Staff (", x.length, ")"],
                          }),
                          e.jsxs("button", {
                            type: "button",
                            onClick: () => u("active"),
                            className: `px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${c === "active" ? "bg-emerald-600 text-white shadow-xs" : "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800/40"}`,
                            children: [
                              e.jsx("span", {
                                className:
                                  "w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse",
                              }),
                              "Active (",
                              x.filter(
                                (t) =>
                                  t.status !== "resigned" &&
                                  t.status !== "terminated",
                              ).length,
                              ")",
                            ],
                          }),
                          e.jsxs("button", {
                            type: "button",
                            onClick: () => u("resigned"),
                            className: `px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${c === "resigned" ? "bg-amber-600 text-white shadow-xs" : "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100 border border-amber-200 dark:border-amber-800/40"}`,
                            children: [
                              "Resigned (",
                              x.filter((t) => t.status === "resigned").length,
                              ")",
                            ],
                          }),
                          e.jsxs("button", {
                            type: "button",
                            onClick: () => u("terminated"),
                            className: `px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${c === "terminated" ? "bg-rose-600 text-white shadow-xs" : "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 hover:bg-rose-100 border border-rose-200 dark:border-rose-800/40"}`,
                            children: [
                              "Terminated (",
                              x.filter((t) => t.status === "terminated").length,
                              ")",
                            ],
                          }),
                        ],
                      }),
                      e.jsxs("div", {
                        className: "text-[11px] font-bold text-slate-400",
                        children: [
                          "Showing ",
                          e.jsx("strong", {
                            className: "text-slate-800 dark:text-slate-200",
                            children: T.length,
                          }),
                          " of ",
                          x.length,
                          " Personnel",
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              _ === "grid"
                ? e.jsx("div", {
                    className:
                      "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6",
                    children: T.map((t) => {
                      var l;
                      const d = xe(t.department),
                        s =
                          t.status === "resigned" || t.status === "terminated";
                      return e.jsxs(
                        "div",
                        {
                          className:
                            "relative rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 shadow-2xs hover:shadow-md transition-all duration-150 flex flex-col justify-between overflow-hidden group",
                          children: [
                            e.jsxs("div", {
                              children: [
                                e.jsxs("div", {
                                  className:
                                    "px-5 pt-4 pb-2 flex items-center justify-between border-b border-slate-100 dark:border-zinc-800/80",
                                  children: [
                                    e.jsx("span", {
                                      className:
                                        "font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200/60 dark:border-zinc-700/60",
                                      children: t.employee_code,
                                    }),
                                    s
                                      ? e.jsxs("span", {
                                          className: `px-2.5 py-0.5 rounded-full text-[11px] font-medium flex items-center gap-1.5 border ${t.status === "resigned" ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/40" : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border-rose-200/60 dark:border-rose-800/40"}`,
                                          children: [
                                            e.jsx("span", {
                                              className: `w-1.5 h-1.5 rounded-full ${t.status === "resigned" ? "bg-amber-500" : "bg-rose-500"}`,
                                            }),
                                            e.jsx("span", {
                                              children:
                                                t.status === "resigned"
                                                  ? "Resigned"
                                                  : "Terminated",
                                            }),
                                          ],
                                        })
                                      : e.jsxs("span", {
                                          className:
                                            "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40",
                                          children: [
                                            e.jsx("span", {
                                              className:
                                                "w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse",
                                            }),
                                            e.jsx("span", {
                                              children: "Active",
                                            }),
                                          ],
                                        }),
                                  ],
                                }),
                                e.jsxs("div", {
                                  className: "p-5 pt-3.5",
                                  children: [
                                    e.jsxs("div", {
                                      className:
                                        "flex items-center gap-3.5 mb-3.5",
                                      children: [
                                        e.jsxs("div", {
                                          className: "relative shrink-0",
                                          children: [
                                            e.jsx("img", {
                                              src: t.avatar,
                                              alt: t.name,
                                              className:
                                                "w-12 h-12 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-zinc-700 shadow-2xs group-hover:scale-105 transition-transform duration-150",
                                            }),
                                            e.jsx("span", {
                                              className: `absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2 ring-white dark:ring-zinc-900 ${t.status === "resigned" ? "bg-amber-500" : t.status === "terminated" ? "bg-rose-600" : "bg-emerald-500"}`,
                                              title: s
                                                ? `${(l = t.status) == null ? void 0 : l.toUpperCase()} (Access Revoked)`
                                                : "Active Account",
                                            }),
                                          ],
                                        }),
                                        e.jsxs("div", {
                                          className: "min-w-0 flex-1",
                                          children: [
                                            e.jsx("h4", {
                                              className:
                                                "text-sm font-semibold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate",
                                              children: t.name,
                                            }),
                                            e.jsx("p", {
                                              className:
                                                "text-xs font-medium text-slate-500 dark:text-zinc-400 truncate mt-0.5",
                                              children: t.designation,
                                            }),
                                            e.jsx("div", {
                                              className: "mt-1",
                                              children: e.jsxs("span", {
                                                className:
                                                  "inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200/60 dark:border-zinc-700/60",
                                                children: [
                                                  e.jsx("span", {
                                                    className: `w-1.5 h-1.5 rounded-full ${d.dot}`,
                                                  }),
                                                  e.jsx("span", {
                                                    className:
                                                      "truncate max-w-[130px]",
                                                    children: K(t.department),
                                                  }),
                                                ],
                                              }),
                                            }),
                                          ],
                                        }),
                                      ],
                                    }),
                                    e.jsxs("div", {
                                      className:
                                        "rounded-xl bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800/80 p-3 space-y-1.5 text-xs",
                                      children: [
                                        e.jsxs("div", {
                                          className:
                                            "flex items-center gap-2 text-[11px] truncate text-slate-600 dark:text-zinc-300",
                                          title: t.email,
                                          children: [
                                            e.jsx(Pe, {
                                              className:
                                                "w-3.5 h-3.5 text-slate-400 shrink-0",
                                            }),
                                            e.jsx("span", {
                                              className: "truncate",
                                              children: t.email,
                                            }),
                                          ],
                                        }),
                                        e.jsxs("div", {
                                          className:
                                            "flex items-center gap-2 text-[11px] truncate text-slate-600 dark:text-zinc-300",
                                          title: t.branch || "Head Office",
                                          children: [
                                            e.jsx(De, {
                                              className:
                                                "w-3.5 h-3.5 text-slate-400 shrink-0",
                                            }),
                                            e.jsx("span", {
                                              className: "truncate",
                                              children:
                                                t.branch || "Head Office",
                                            }),
                                          ],
                                        }),
                                        e.jsxs("div", {
                                          className:
                                            "flex items-center gap-2 text-[11px] truncate text-slate-600 dark:text-zinc-300",
                                          title: t.shift || "General Shift",
                                          children: [
                                            e.jsx(Le, {
                                              className:
                                                "w-3.5 h-3.5 text-slate-400 shrink-0",
                                            }),
                                            e.jsx("span", {
                                              className: "truncate",
                                              children:
                                                t.shift || "General Shift",
                                            }),
                                          ],
                                        }),
                                        e.jsxs("div", {
                                          className:
                                            "flex items-center gap-2 text-[11px] text-slate-400 dark:text-zinc-500 pt-1.5 border-t border-slate-200/60 dark:border-zinc-700/50",
                                          children: [
                                            e.jsx(Ie, {
                                              className:
                                                "w-3.5 h-3.5 text-slate-400 shrink-0",
                                            }),
                                            e.jsxs("span", {
                                              children: [
                                                "Joined ",
                                                ce(t.joining_date),
                                              ],
                                            }),
                                          ],
                                        }),
                                      ],
                                    }),
                                  ],
                                }),
                              ],
                            }),
                            e.jsxs("div", {
                              className:
                                "p-3 px-5 border-t border-slate-100 dark:border-zinc-800/80 bg-slate-50/50 dark:bg-zinc-900/50 flex items-center justify-between gap-2",
                              children: [
                                (r === "super_admin" || r === "hr_manager") &&
                                  e.jsxs("div", {
                                    className:
                                      "flex items-center gap-1.5 shrink-0",
                                    children: [
                                      e.jsx("button", {
                                        type: "button",
                                        onClick: () => {
                                          (z({
                                            id: t.userId || t.user_id || t.id,
                                            name: t.name,
                                            email: t.email,
                                            role: t.role || "employee",
                                            role_name: t.role || "employee",
                                            status: t.status || "active",
                                            avatar: t.avatar,
                                            department: t.department,
                                            designation: t.designation,
                                            employee_code: t.employee_code,
                                          }),
                                            P(!0));
                                        },
                                        className:
                                          "w-8 h-8 rounded-lg bg-white hover:bg-slate-50 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 flex items-center justify-center transition-colors cursor-pointer shadow-2xs",
                                        title: `Manage security roles & permissions for ${t.name}`,
                                        children: e.jsx(V, {
                                          className: "w-3.5 h-3.5",
                                        }),
                                      }),
                                      e.jsx("button", {
                                        type: "button",
                                        onClick: async () => {
                                          try {
                                            const m = !t.allowMobilePunch;
                                            (p((y) =>
                                              y.map((H) =>
                                                H.id === t.id
                                                  ? {
                                                      ...H,
                                                      allowMobilePunch: m,
                                                    }
                                                  : H,
                                              ),
                                            ),
                                              await B.updateEmployee(t.id, {
                                                allowMobilePunch: m,
                                              }),
                                              N(
                                                m
                                                  ? `TopCrane mobile check-in authorized for ${t.name}`
                                                  : `TopCrane mobile check-in revoked for ${t.name}`,
                                              ));
                                          } catch (m) {
                                            (N(
                                              m.message ||
                                                "Failed to update mobile permission",
                                            ),
                                              k());
                                          }
                                        },
                                        className: `w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shadow-2xs ${t.allowMobilePunch ? "bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-700 border-emerald-200/80 hover:border-rose-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50" : "bg-white hover:bg-slate-50 text-slate-400 hover:text-slate-600 border-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700 dark:text-zinc-400"}`,
                                        title: t.allowMobilePunch
                                          ? `TopCrane mobile check-in is ACTIVE for ${t.name}. Click to lock.`
                                          : `TopCrane mobile check-in is LOCKED for ${t.name}. Click to authorize.`,
                                        children: e.jsx(ie, {
                                          className: "w-3.5 h-3.5",
                                        }),
                                      }),
                                      e.jsx("button", {
                                        type: "button",
                                        onClick: () => D(t),
                                        className:
                                          "w-8 h-8 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80 flex items-center justify-center transition-colors cursor-pointer shadow-2xs",
                                        title: `Reset password for ${t.name}`,
                                        children: e.jsx(V, {
                                          className:
                                            "w-3.5 h-3.5 text-amber-600",
                                        }),
                                      }),
                                      s
                                        ? e.jsx("span", {
                                            className:
                                              "w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center shrink-0",
                                            title:
                                              "Separated employee. Web & app access revoked.",
                                            children: e.jsx(Q, {
                                              className:
                                                "w-3.5 h-3.5 text-rose-500",
                                            }),
                                          })
                                        : e.jsx("button", {
                                            type: "button",
                                            onClick: () => W(t),
                                            className:
                                              "w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/80 flex items-center justify-center transition-colors cursor-pointer shadow-2xs",
                                            title: `Initiate Exit (Resignation / Termination) for ${t.name}`,
                                            children: e.jsx(de, {
                                              className:
                                                "w-3.5 h-3.5 text-rose-600",
                                            }),
                                          }),
                                    ],
                                  }),
                                re(a, t)
                                  ? e.jsxs("button", {
                                      type: "button",
                                      onClick: () => J(t),
                                      className:
                                        "flex-1 py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer group/btn",
                                      title: `View comprehensive profile of ${t.name}`,
                                      children: [
                                        e.jsx("span", {
                                          className: "truncate",
                                          children: "View Profile",
                                        }),
                                        e.jsx(g, {
                                          className:
                                            "w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform",
                                        }),
                                      ],
                                    })
                                  : e.jsxs("span", {
                                      className:
                                        "flex-1 py-1.5 px-3 text-[11px] font-medium text-slate-400 bg-slate-50 dark:bg-zinc-800/50 rounded-lg border border-slate-200/60 dark:border-zinc-700/60 flex items-center justify-center gap-1",
                                      children: [
                                        e.jsx(Q, {
                                          className: "w-3 h-3 text-slate-400",
                                        }),
                                        e.jsx("span", {
                                          children: "Confidential",
                                        }),
                                      ],
                                    }),
                              ],
                            }),
                          ],
                        },
                        t.id,
                      );
                    }),
                  })
                : e.jsx("div", {
                    className:
                      "bg-white dark:bg-[#15171C] rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-xs overflow-hidden",
                    children: e.jsx("div", {
                      className: "overflow-x-auto",
                      children: e.jsxs("table", {
                        className: "w-full text-left text-xs",
                        children: [
                          e.jsx("thead", {
                            children: e.jsxs("tr", {
                              className:
                                "border-b border-slate-100 dark:border-white/5 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider bg-slate-50/70 dark:bg-white/2",
                              children: [
                                e.jsx("th", {
                                  className: "py-3.5 pl-5",
                                  children: "Staff Identity",
                                }),
                                e.jsx("th", {
                                  className: "py-3.5 px-3",
                                  children: "Role & Title",
                                }),
                                e.jsx("th", {
                                  className: "py-3.5 px-3",
                                  children: "Department",
                                }),
                                e.jsx("th", {
                                  className: "py-3.5 px-3",
                                  children: "Branch & Shift",
                                }),
                                e.jsx("th", {
                                  className: "py-3.5 px-3",
                                  children: "Contact",
                                }),
                                e.jsx("th", {
                                  className: "py-3.5 px-3",
                                  children: "Status",
                                }),
                                e.jsx("th", {
                                  className: "py-3.5 px-3 text-center",
                                  children: "Mobile Punch",
                                }),
                                e.jsx("th", {
                                  className: "py-3.5 pr-5 text-right",
                                  children: "Actions",
                                }),
                              ],
                            }),
                          }),
                          e.jsx("tbody", {
                            className:
                              "divide-y divide-slate-100 dark:divide-white/5",
                            children: T.map((t) => {
                              const d = xe(t.department),
                                s =
                                  t.status === "resigned" ||
                                  t.status === "terminated";
                              return e.jsxs(
                                "tr",
                                {
                                  className:
                                    "hover:bg-slate-50/80 dark:hover:bg-white/3 transition-colors group",
                                  children: [
                                    e.jsx("td", {
                                      className: "py-3 pl-5",
                                      children: e.jsxs("div", {
                                        className: "flex items-center gap-3",
                                        children: [
                                          e.jsx("img", {
                                            src: t.avatar,
                                            alt: t.name,
                                            className:
                                              "w-9 h-9 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-white/10",
                                          }),
                                          e.jsxs("div", {
                                            children: [
                                              e.jsx("p", {
                                                className:
                                                  "font-black text-slate-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-lime-400 transition-colors",
                                                children: t.name,
                                              }),
                                              e.jsx("span", {
                                                className:
                                                  "font-mono text-[10px] text-slate-400",
                                                children: t.employee_code,
                                              }),
                                            ],
                                          }),
                                        ],
                                      }),
                                    }),
                                    e.jsxs("td", {
                                      className: "py-3 px-3",
                                      children: [
                                        e.jsx("p", {
                                          className:
                                            "font-bold text-slate-800 dark:text-slate-200",
                                          children: t.designation,
                                        }),
                                        e.jsxs("p", {
                                          className:
                                            "text-[10px] text-slate-400",
                                          children: [
                                            "Joined ",
                                            ce(t.joining_date),
                                          ],
                                        }),
                                      ],
                                    }),
                                    e.jsx("td", {
                                      className: "py-3 px-3",
                                      children: e.jsxs("span", {
                                        className: `inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${d.bg} ${d.text} ${d.border}`,
                                        children: [
                                          e.jsx("span", {
                                            className: `w-1.5 h-1.5 rounded-full ${d.dot}`,
                                          }),
                                          e.jsx("span", {
                                            children: K(t.department),
                                          }),
                                        ],
                                      }),
                                    }),
                                    e.jsxs("td", {
                                      className: "py-3 px-3",
                                      children: [
                                        e.jsx("p", {
                                          className:
                                            "font-semibold text-slate-700 dark:text-slate-300",
                                          children: t.branch || "Head Office",
                                        }),
                                        e.jsx("p", {
                                          className:
                                            "text-[10px] text-slate-400 truncate max-w-[140px]",
                                          children: t.shift || "General Shift",
                                        }),
                                      ],
                                    }),
                                    e.jsxs("td", {
                                      className: "py-3 px-3",
                                      children: [
                                        e.jsx("p", {
                                          className:
                                            "font-mono text-slate-600 dark:text-slate-400 text-[11px] truncate max-w-[180px]",
                                          children: t.email,
                                        }),
                                        e.jsx("p", {
                                          className:
                                            "text-[10px] text-slate-400",
                                          children:
                                            t.phone || "+91 98765 43210",
                                        }),
                                      ],
                                    }),
                                    e.jsx("td", {
                                      className: "py-3 px-3",
                                      children: s
                                        ? e.jsx("span", {
                                            className: `px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 ${t.status === "resigned" ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/60" : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300/60"}`,
                                            children:
                                              t.status === "resigned"
                                                ? "Resigned"
                                                : "Terminated",
                                          })
                                        : e.jsxs("span", {
                                            className:
                                              "px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300/60 inline-flex items-center gap-1",
                                            children: [
                                              e.jsx("span", {
                                                className:
                                                  "w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse",
                                              }),
                                              "Active",
                                            ],
                                          }),
                                    }),
                                    e.jsx("td", {
                                      className: "py-3 px-3 text-center",
                                      children:
                                        r === "super_admin" ||
                                        r === "hr_manager"
                                          ? e.jsxs("button", {
                                              type: "button",
                                              onClick: async () => {
                                                try {
                                                  const l = !t.allowMobilePunch;
                                                  (p((m) =>
                                                    m.map((y) =>
                                                      y.id === t.id
                                                        ? {
                                                            ...y,
                                                            allowMobilePunch: l,
                                                          }
                                                        : y,
                                                    ),
                                                  ),
                                                    await B.updateEmployee(
                                                      t.id,
                                                      { allowMobilePunch: l },
                                                    ),
                                                    N(
                                                      l
                                                        ? `TopCrane mobile check-in authorized for ${t.name}`
                                                        : `TopCrane mobile check-in revoked for ${t.name}`,
                                                    ));
                                                } catch (l) {
                                                  (N(
                                                    l.message ||
                                                      "Failed to update mobile permission",
                                                  ),
                                                    k());
                                                }
                                              },
                                              className: `px-2.5 py-1 rounded-xl text-[10px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1 ${t.allowMobilePunch ? "bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-700 border-emerald-200" : "bg-slate-100 hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 border-slate-200"}`,
                                              title: t.allowMobilePunch
                                                ? "Punch active. Click to lock"
                                                : "Punch locked. Click to authorize",
                                              children: [
                                                e.jsx(ie, {
                                                  className: "w-3 h-3",
                                                }),
                                                e.jsx("span", {
                                                  children: t.allowMobilePunch
                                                    ? "Allowed"
                                                    : "Locked",
                                                }),
                                              ],
                                            })
                                          : e.jsx("span", {
                                              className:
                                                "text-[10px] text-slate-400",
                                              children: t.allowMobilePunch
                                                ? "Allowed"
                                                : "Locked",
                                            }),
                                    }),
                                    e.jsx("td", {
                                      className: "py-3 pr-5 text-right",
                                      children: e.jsxs("div", {
                                        className:
                                          "flex items-center justify-end gap-1.5",
                                        children: [
                                          (r === "super_admin" ||
                                            r === "hr_manager") &&
                                            e.jsxs(e.Fragment, {
                                              children: [
                                                e.jsx("button", {
                                                  type: "button",
                                                  onClick: () => {
                                                    (z({
                                                      id:
                                                        t.userId ||
                                                        t.user_id ||
                                                        t.id,
                                                      name: t.name,
                                                      email: t.email,
                                                      role:
                                                        t.role || "employee",
                                                      role_name:
                                                        t.role || "employee",
                                                      status:
                                                        t.status || "active",
                                                      avatar: t.avatar,
                                                      department: t.department,
                                                      designation:
                                                        t.designation,
                                                      employee_code:
                                                        t.employee_code,
                                                    }),
                                                      P(!0));
                                                  },
                                                  className:
                                                    "p-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 transition-all cursor-pointer",
                                                  title: "Rights",
                                                  children: e.jsx(V, {
                                                    className: "w-3.5 h-3.5",
                                                  }),
                                                }),
                                                e.jsx("button", {
                                                  type: "button",
                                                  onClick: () => D(t),
                                                  className:
                                                    "p-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition-all cursor-pointer",
                                                  title: `Reset password for ${t.name}`,
                                                  children: e.jsx(Q, {
                                                    className:
                                                      "w-3.5 h-3.5 text-amber-600",
                                                  }),
                                                }),
                                                !s &&
                                                  e.jsx("button", {
                                                    type: "button",
                                                    onClick: () => W(t),
                                                    className:
                                                      "p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-all cursor-pointer",
                                                    title: "Exit Separation",
                                                    children: e.jsx(de, {
                                                      className: "w-3.5 h-3.5",
                                                    }),
                                                  }),
                                              ],
                                            }),
                                          re(a, t)
                                            ? e.jsxs("button", {
                                                type: "button",
                                                onClick: () => J(t),
                                                className:
                                                  "px-3 py-1.5 rounded-xl bg-[#111214] text-white hover:bg-[#A3E635] hover:text-[#111214] text-xs font-bold transition-all inline-flex items-center gap-1 cursor-pointer",
                                                children: [
                                                  e.jsx("span", {
                                                    children: "Profile",
                                                  }),
                                                  e.jsx(g, {
                                                    className: "w-3.5 h-3.5",
                                                  }),
                                                ],
                                              })
                                            : e.jsx("span", {
                                                className:
                                                  "text-[10px] text-slate-400",
                                                children: "Restricted",
                                              }),
                                        ],
                                      }),
                                    }),
                                  ],
                                },
                                t.id,
                              );
                            }),
                          }),
                        ],
                      }),
                    }),
                  }),
              T.length === 0 &&
                !X &&
                e.jsxs("div", {
                  className:
                    "text-center py-16 bg-white dark:bg-[#15171C] rounded-3xl border border-dashed border-slate-200 dark:border-white/10 p-8",
                  children: [
                    e.jsx("div", {
                      className:
                        "w-14 h-14 rounded-3xl bg-slate-100 dark:bg-white/5 text-slate-400 flex items-center justify-center mx-auto mb-3",
                      children: e.jsx(ne, { className: "w-7 h-7" }),
                    }),
                    e.jsx("h4", {
                      className:
                        "text-base font-black text-slate-800 dark:text-white",
                      children: "No employees match criteria",
                    }),
                    e.jsxs("p", {
                      className: "text-xs text-slate-500 mt-1 max-w-sm mx-auto",
                      children: [
                        'No personnel found matching "',
                        f,
                        '" with the selected department or status filters.',
                      ],
                    }),
                    e.jsx("button", {
                      type: "button",
                      onClick: () => {
                        (R(""), $("all"), u("all"));
                      },
                      className:
                        "mt-4 px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition-all cursor-pointer",
                      children: "Reset All Filters",
                    }),
                  ],
                }),
            ],
          })
        : e.jsxs("div", {
            className: "grid grid-cols-1 lg:grid-cols-3 gap-6",
            children: [
              e.jsxs(ae, {
                className: "lg:col-span-2",
                children: [
                  e.jsxs("div", {
                    className: "flex items-center justify-between mb-4",
                    children: [
                      e.jsxs("div", {
                        children: [
                          e.jsx("h3", {
                            className: "text-base font-bold text-primaryText",
                            children: "Pending Leave Approval Queue",
                          }),
                          e.jsx("p", {
                            className: "text-xs text-secondaryText",
                            children:
                              "Employee time-off requests requiring authorization",
                          }),
                        ],
                      }),
                      e.jsxs(se, {
                        variant: "pending",
                        dot: !0,
                        children: [A.length, " Pending"],
                      }),
                    ],
                  }),
                  A.length === 0
                    ? e.jsxs("div", {
                        className:
                          "text-center py-10 text-secondaryText text-xs",
                        children: [
                          e.jsx(Oe, {
                            className:
                              "w-8 h-8 text-brand-500 mx-auto mb-2 opacity-80",
                          }),
                          "All pending leave and regularization requests have been cleared!",
                        ],
                      })
                    : e.jsx("div", {
                        className: "space-y-3",
                        children: A.map((t) =>
                          e.jsxs(
                            "div",
                            {
                              className:
                                "p-4 rounded-2xl bg-slate-50/80 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
                              children: [
                                e.jsxs("div", {
                                  className: "flex items-center gap-3",
                                  children: [
                                    e.jsx("img", {
                                      src: t.avatar,
                                      alt: t.employeeName,
                                      className:
                                        "w-10 h-10 rounded-2xl object-cover ring-2 ring-white",
                                    }),
                                    e.jsxs("div", {
                                      children: [
                                        e.jsxs("div", {
                                          className: "flex items-center gap-2",
                                          children: [
                                            e.jsx("p", {
                                              className:
                                                "text-xs font-bold text-primaryText",
                                              children: t.employeeName,
                                            }),
                                            e.jsx(se, {
                                              variant: "info",
                                              className: "text-[10px] py-0",
                                              children: t.department,
                                            }),
                                          ],
                                        }),
                                        e.jsxs("p", {
                                          className:
                                            "text-[11px] text-secondaryText mt-0.5",
                                          children: [
                                            t.type,
                                            " (",
                                            t.days,
                                            " days: ",
                                            t.startDate,
                                            " to ",
                                            t.endDate,
                                            ")",
                                          ],
                                        }),
                                        e.jsxs("p", {
                                          className:
                                            "text-[11px] text-slate-500 italic mt-0.5",
                                          children: ['"', t.reason, '"'],
                                        }),
                                      ],
                                    }),
                                  ],
                                }),
                                e.jsxs("div", {
                                  className:
                                    "flex items-center gap-2 self-end sm:self-center",
                                  children: [
                                    e.jsx(G, {
                                      size: "sm",
                                      variant: "primary",
                                      onClick: () => he(t.id),
                                      className:
                                        "text-xs py-1 px-3 bg-brand-600",
                                      children: "Approve",
                                    }),
                                    e.jsx(G, {
                                      size: "sm",
                                      variant: "danger",
                                      onClick: () => be(t),
                                      className: "text-xs py-1 px-3",
                                      children: "Reject",
                                    }),
                                  ],
                                }),
                              ],
                            },
                            t.id,
                          ),
                        ),
                      }),
                ],
              }),
              e.jsxs(ae, {
                className: "flex flex-col justify-between",
                children: [
                  e.jsxs("div", {
                    children: [
                      e.jsx("h3", {
                        className: "text-base font-bold text-primaryText mb-1",
                        children: "HR Fast Actions",
                      }),
                      e.jsx("p", {
                        className: "text-xs text-secondaryText mb-4",
                        children: "Administrative controls",
                      }),
                      e.jsxs("div", {
                        className: "space-y-2.5",
                        children: [
                          e.jsxs("button", {
                            onClick: () => v((t) => ({ ...t, applyLeave: !0 })),
                            className:
                              "w-full p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between text-xs font-semibold text-primaryText transition-colors",
                            children: [
                              e.jsxs("div", {
                                className: "flex items-center gap-2.5",
                                children: [
                                  e.jsx(oe, {
                                    className: "w-4 h-4 text-brand-600",
                                  }),
                                  e.jsx("span", {
                                    children: "Record Employee Leave",
                                  }),
                                ],
                              }),
                              e.jsx(g, {
                                className: "w-3.5 h-3.5 text-secondaryText",
                              }),
                            ],
                          }),
                          e.jsxs("button", {
                            onClick: () => v((t) => ({ ...t, createTask: !0 })),
                            className:
                              "w-full p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between text-xs font-semibold text-primaryText transition-colors",
                            children: [
                              e.jsxs("div", {
                                className: "flex items-center gap-2.5",
                                children: [
                                  e.jsx(Ue, {
                                    className: "w-4 h-4 text-accent-700",
                                  }),
                                  e.jsx("span", {
                                    children: "Assign Team Deliverable",
                                  }),
                                ],
                              }),
                              e.jsx(g, {
                                className: "w-3.5 h-3.5 text-secondaryText",
                              }),
                            ],
                          }),
                          e.jsxs("button", {
                            onClick: () => E("payroll"),
                            className:
                              "w-full p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between text-xs font-semibold text-primaryText transition-colors",
                            children: [
                              e.jsxs("div", {
                                className: "flex items-center gap-2.5",
                                children: [
                                  e.jsx(He, {
                                    className: "w-4 h-4 text-amber-600",
                                  }),
                                  e.jsx("span", {
                                    children: "Run Monthly Payroll Cycle",
                                  }),
                                ],
                              }),
                              e.jsx(g, {
                                className: "w-3.5 h-3.5 text-secondaryText",
                              }),
                            ],
                          }),
                          e.jsxs("button", {
                            onClick: () => E("ai_insights"),
                            className:
                              "w-full p-3 rounded-2xl bg-accent-50/60 hover:bg-accent-100/80 border border-accent-200/50 flex items-center justify-between text-xs font-semibold text-accent-800 transition-colors",
                            children: [
                              e.jsxs("div", {
                                className: "flex items-center gap-2.5",
                                children: [
                                  e.jsx(Fe, {
                                    className: "w-4 h-4 text-accent-600",
                                  }),
                                  e.jsx("span", {
                                    children: "Run AI Attrition Risk Scan",
                                  }),
                                ],
                              }),
                              e.jsx(g, {
                                className: "w-3.5 h-3.5 text-accent-600",
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    className:
                      "p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-secondaryText mt-4",
                    children: [
                      e.jsx("p", {
                        className: "font-semibold text-primaryText",
                        children: "Statutory Compliance Status",
                      }),
                      e.jsx("p", {
                        className: "text-[11px] mt-0.5",
                        children:
                          "PF & ESIC Challan filing for August 2026 completed • TDS reports ready.",
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
      e.jsx(Ce, {
        isOpen: ge,
        onClose: () => {
          (P(!1), z(null));
        },
        user: ue,
        onSuccess: (t) => {
          p((d) =>
            d.map((s) =>
              s.userId === t.id ||
              s.user_id === t.id ||
              s.id === t.id ||
              s.email === t.email
                ? { ...s, role: t.role_name }
                : s,
            ),
          );
        },
      }),
      e.jsx(Ae, { isOpen: !!q, onClose: () => D(null), employee: q }),
    ],
  });
};
export { nt as AdminDashboard };
