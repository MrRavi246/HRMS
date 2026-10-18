import { j as e } from "./query-BUaLu7V8.js";
import { R as $e, r as p } from "./vendor-Bgx1Y20f.js";
import { u as Le, M as ye } from "./index-C2bREkv3.js";
import {
  b as Te,
  c as Fe,
  d as Ie,
  e as He,
  f as Ue,
  g as Be,
  h as Ve,
  i as We,
} from "./useHRMSQueries-CU9RI9oj.js";
import { HierarchyView as Ge } from "./HierarchyView-C71oIjRt.js";
import { T as Ce, c as Qe } from "./TodayAttendanceModal-DbM3LOJp.js";
import {
  aG as qe,
  d as Ke,
  a7 as Y,
  C as Ye,
  b as ie,
  a2 as J,
  B as de,
  aH as Je,
  U as Xe,
  aI as Ze,
  Q as we,
  s as et,
  n as ze,
  aJ as tt,
} from "./icons-BGp99mzt.js";
import "./socket-C040XL7Y.js";
import "./state-B8MFFT3Q.js";
import "./Card-7uYXi01b.js";
import "./Button-NHbzLn7q.js";
import "./Badge-D2pTHd_S.js";
import "./MetricCard-DMA7hUVL.js";
import "./employeeExtendedData-DFikHB6T.js";
import "./MasterModal-CH-aks-F.js";
import "./utils-DfFUgZUs.js";
import "./charts-CAKvI4EF.js";
const Ee = $e.memo(
  ({
    metrics: l,
    branchCount: u = 6,
    pendingLeavesCount: E = 3,
    monthlyCTC: A = "₹1.84 crore",
    ctcPeriod: D = "Sep run · 30 Sep",
    newJoinersCount: X = 6,
    onViewEmployeeDetail: oe,
    onNavigateTab: n,
    onViewAllStaff: v,
  }) => {
    const [_, S] = p.useState(null),
      B =
        l.totalEmployees > 0
          ? Math.round((l.presentEmployees / l.totalEmployees) * 100)
          : 0,
      d =
        l.totalEmployees > 0
          ? ((l.lateEmployees / l.totalEmployees) * 100).toFixed(1)
          : "0",
      a =
        l.totalEmployees > 0
          ? ((l.onLeaveEmployees / l.totalEmployees) * 100).toFixed(1)
          : "0",
      M =
        l.totalEmployees > 0
          ? ((l.absentEmployees / l.totalEmployees) * 100).toFixed(1)
          : "0",
      o = new Date();
    o.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const m = o.toLocaleDateString("en-US", { month: "long" }),
      b = (j) => {
        j === "payroll" ? n == null || n("payroll") : S(j);
      },
      f = () => {
        v ? v() : n ? n("employees") : S("total");
      },
      h = A.match(/(₹[\d.]+)\s*(.*)/),
      V = h ? h[1] : A,
      g = h && h[2] ? h[2] : "";
    return e.jsxs("div", {
      className: "space-y-5 text-slate-900 dark:text-zinc-100",
      children: [
        e.jsxs("div", {
          className:
            "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
          children: [
            e.jsx("div", {
              children: e.jsx("h2", {
                className:
                  "text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100",
                children: "Workforce overview",
              }),
            }),
            e.jsxs("div", {
              className: "flex items-center gap-3 self-start sm:self-auto",
              children: [
                e.jsxs("div", {
                  className:
                    "flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300",
                  children: [
                    e.jsx("span", {
                      className:
                        "w-2 h-2 rounded-full bg-emerald-500 animate-pulse",
                    }),
                    e.jsx("span", { children: "Live" }),
                  ],
                }),
                e.jsx("button", {
                  onClick: f,
                  className:
                    "px-3.5 py-1.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700/70 text-slate-800 dark:text-zinc-200 rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer",
                  children: "View all staff",
                }),
              ],
            }),
          ],
        }),
        e.jsxs("div", {
          className: "space-y-2",
          children: [
            e.jsx("h3", {
              className: "text-xs font-bold text-slate-900 dark:text-zinc-200",
              children: "Today",
            }),
            e.jsx("div", {
              className:
                "bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 overflow-hidden shadow-2xs",
              children: e.jsxs("div", {
                className:
                  "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-zinc-800",
                children: [
                  e.jsxs("div", {
                    onClick: () => b("present"),
                    className:
                      "p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group",
                    title: "Click to inspect present staff",
                    children: [
                      e.jsxs("div", {
                        className: "flex items-center gap-2",
                        children: [
                          e.jsx("span", {
                            className:
                              "w-2 h-2 rounded-[2px] bg-emerald-600 shrink-0",
                          }),
                          e.jsx("span", {
                            className:
                              "text-xs font-medium text-slate-700 dark:text-zinc-300",
                            children: "Present",
                          }),
                        ],
                      }),
                      e.jsx("div", {
                        className: "my-3",
                        children: e.jsx("span", {
                          className:
                            "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                          children: l.presentEmployees,
                        }),
                      }),
                      e.jsxs("div", {
                        className:
                          "flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal",
                        children: [
                          e.jsx("span", { children: "On time" }),
                          e.jsxs("span", {
                            className: "tabular-nums",
                            children: [B, "%"],
                          }),
                        ],
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    onClick: () => b("late"),
                    className:
                      "p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group",
                    title: "Click to inspect late arrivals",
                    children: [
                      e.jsxs("div", {
                        className: "flex items-center gap-2",
                        children: [
                          e.jsx("span", {
                            className:
                              "w-2 h-2 rounded-[2px] bg-amber-600 shrink-0",
                          }),
                          e.jsx("span", {
                            className:
                              "text-xs font-medium text-slate-700 dark:text-zinc-300",
                            children: "Late",
                          }),
                        ],
                      }),
                      e.jsx("div", {
                        className: "my-3",
                        children: e.jsx("span", {
                          className:
                            "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                          children: l.lateEmployees,
                        }),
                      }),
                      e.jsxs("div", {
                        className:
                          "flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal",
                        children: [
                          e.jsx("span", { children: "After 09:30" }),
                          e.jsxs("span", {
                            className: "tabular-nums",
                            children: [d, "%"],
                          }),
                        ],
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    onClick: () => b("on_leave"),
                    className:
                      "p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group",
                    title: "Click to inspect staff on leave",
                    children: [
                      e.jsxs("div", {
                        className: "flex items-center gap-2",
                        children: [
                          e.jsx("span", {
                            className:
                              "w-2 h-2 rounded-[2px] bg-blue-600 shrink-0",
                          }),
                          e.jsx("span", {
                            className:
                              "text-xs font-medium text-slate-700 dark:text-zinc-300",
                            children: "On leave",
                          }),
                        ],
                      }),
                      e.jsx("div", {
                        className: "my-3",
                        children: e.jsx("span", {
                          className:
                            "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                          children: l.onLeaveEmployees,
                        }),
                      }),
                      e.jsxs("div", {
                        className:
                          "flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal",
                        children: [
                          e.jsx("span", { children: "Approved" }),
                          e.jsxs("span", {
                            className: "tabular-nums",
                            children: [a, "%"],
                          }),
                        ],
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    onClick: () => b("absent"),
                    className:
                      "p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group",
                    title: "Click to inspect absent / unpunched staff",
                    children: [
                      e.jsxs("div", {
                        className: "flex items-center gap-2",
                        children: [
                          e.jsx("span", {
                            className:
                              "w-2 h-2 rounded-[2px] bg-rose-600 shrink-0",
                          }),
                          e.jsx("span", {
                            className:
                              "text-xs font-medium text-slate-700 dark:text-zinc-300",
                            children: "Absent",
                          }),
                        ],
                      }),
                      e.jsx("div", {
                        className: "my-3",
                        children: e.jsx("span", {
                          className:
                            "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                          children: l.absentEmployees,
                        }),
                      }),
                      e.jsxs("div", {
                        className:
                          "flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal",
                        children: [
                          e.jsx("span", { children: "Not punched in" }),
                          e.jsxs("span", {
                            className: "tabular-nums",
                            children: [M, "%"],
                          }),
                        ],
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    onClick: () => b("payroll"),
                    className:
                      "p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group",
                    title: "Click to view payroll ledger",
                    children: [
                      e.jsx("div", {
                        className: "flex items-center gap-2",
                        children: e.jsx("span", {
                          className:
                            "text-xs font-medium text-slate-700 dark:text-zinc-300",
                          children: "Payroll accrued",
                        }),
                      }),
                      e.jsx("div", {
                        className: "my-3",
                        children: e.jsx("span", {
                          className:
                            "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                          children: l.dailyWorkingPayrollFormatted,
                        }),
                      }),
                      e.jsxs("div", {
                        className:
                          "flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal",
                        children: [
                          e.jsxs("span", {
                            children: [
                              "From ",
                              l.workingEmployeesCount || 1,
                              " working",
                            ],
                          }),
                          e.jsx("span", { children: "Daily pay" }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            }),
          ],
        }),
        e.jsxs("div", {
          className: "space-y-2",
          children: [
            e.jsxs("div", {
              className: "flex items-center justify-between",
              children: [
                e.jsx("h3", {
                  className:
                    "text-xs font-bold text-slate-900 dark:text-zinc-200",
                  children: m,
                }),
                e.jsx("span", {
                  className: "text-xs text-slate-500 dark:text-zinc-400",
                  children:
                    E > 0
                      ? `${E} item${E > 1 ? "s" : ""} needs your sign-off`
                      : "All items signed off",
                }),
              ],
            }),
            e.jsx("div", {
              className:
                "bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 overflow-hidden shadow-2xs",
              children: e.jsxs("div", {
                className:
                  "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-zinc-800",
                children: [
                  e.jsxs("div", {
                    className: "p-4 sm:p-5 flex flex-col justify-between",
                    children: [
                      e.jsxs("div", {
                        children: [
                          e.jsxs("div", {
                            className: "flex items-center justify-between",
                            children: [
                              e.jsx("span", {
                                className:
                                  "text-xs font-medium text-slate-700 dark:text-zinc-300",
                                children: "Leave approvals",
                              }),
                              e.jsxs("span", {
                                className:
                                  "text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1.5",
                                children: [
                                  e.jsx("span", {
                                    className:
                                      "w-1.5 h-1.5 rounded-full bg-amber-500",
                                  }),
                                  "Needs action",
                                ],
                              }),
                            ],
                          }),
                          e.jsxs("div", {
                            className: "my-3",
                            children: [
                              e.jsx("span", {
                                className:
                                  "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                                children: E,
                              }),
                              e.jsx("span", {
                                className:
                                  "text-xs text-slate-500 dark:text-zinc-400 ml-1.5 font-normal",
                                children: "pending",
                              }),
                            ],
                          }),
                          e.jsx("p", {
                            className:
                              "text-xs text-slate-400 dark:text-zinc-500 mb-4",
                            children: "Awaiting executive sign-off",
                          }),
                        ],
                      }),
                      e.jsx("button", {
                        onClick: () => (n == null ? void 0 : n("leaves")),
                        className:
                          "px-4 py-2 bg-slate-950 dark:bg-zinc-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-950 rounded-lg text-xs font-semibold transition-colors cursor-pointer w-fit inline-flex items-center",
                        children: "Review requests",
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    className: "p-4 sm:p-5 flex flex-col justify-between",
                    children: [
                      e.jsxs("div", {
                        children: [
                          e.jsxs("div", {
                            className: "flex items-center justify-between",
                            children: [
                              e.jsx("span", {
                                className:
                                  "text-xs font-medium text-slate-700 dark:text-zinc-300",
                                children: "CTC disbursement",
                              }),
                              e.jsx("span", {
                                className:
                                  "text-xs text-slate-400 dark:text-zinc-500",
                                children: D,
                              }),
                            ],
                          }),
                          e.jsxs("div", {
                            className: "my-3",
                            children: [
                              e.jsx("span", {
                                className:
                                  "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                                children: V,
                              }),
                              g &&
                                e.jsx("span", {
                                  className:
                                    "text-xs text-slate-500 dark:text-zinc-400 ml-1.5 font-normal",
                                  children: g,
                                }),
                            ],
                          }),
                          e.jsx("p", {
                            className:
                              "text-xs text-slate-400 dark:text-zinc-500 mb-4",
                            children: "Disbursed on schedule",
                          }),
                        ],
                      }),
                      e.jsx("button", {
                        onClick: () => (n == null ? void 0 : n("payroll")),
                        className:
                          "text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:underline cursor-pointer transition-colors text-left w-fit mt-auto",
                        children: "View run details",
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    className: "p-4 sm:p-5 flex flex-col justify-between",
                    children: [
                      e.jsxs("div", {
                        children: [
                          e.jsxs("div", {
                            className: "flex items-center justify-between",
                            children: [
                              e.jsx("span", {
                                className:
                                  "text-xs font-medium text-slate-700 dark:text-zinc-300",
                                children: "New joiners",
                              }),
                              e.jsx("span", {
                                className:
                                  "text-xs text-slate-400 dark:text-zinc-500",
                                children: "In induction",
                              }),
                            ],
                          }),
                          e.jsxs("div", {
                            className: "my-3",
                            children: [
                              e.jsx("span", {
                                className:
                                  "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                                children: X,
                              }),
                              e.jsx("span", {
                                className:
                                  "text-xs text-slate-500 dark:text-zinc-400 ml-1.5 font-normal",
                                children: "this month",
                              }),
                            ],
                          }),
                          e.jsxs("div", {
                            className: "space-y-1.5 mb-4",
                            children: [
                              e.jsxs("div", {
                                className:
                                  "flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400",
                                children: [
                                  e.jsx("span", { children: "Documents" }),
                                  e.jsx("span", {
                                    className: "tabular-nums",
                                    children: "6/6",
                                  }),
                                ],
                              }),
                              e.jsx("div", {
                                className: "grid grid-cols-6 gap-1",
                                children: [1, 2, 3, 4, 5, 6].map((j) =>
                                  e.jsx(
                                    "div",
                                    {
                                      className:
                                        "h-1 rounded-full bg-slate-900 dark:bg-zinc-200",
                                    },
                                    j,
                                  ),
                                ),
                              }),
                            ],
                          }),
                        ],
                      }),
                      e.jsx("button", {
                        onClick: () => (n == null ? void 0 : n("employees")),
                        className:
                          "text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:underline cursor-pointer transition-colors text-left w-fit mt-auto",
                        children: "View onboarding",
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    className: "p-4 sm:p-5 flex flex-col justify-between",
                    children: [
                      e.jsxs("div", {
                        children: [
                          e.jsxs("div", {
                            className: "flex items-center justify-between",
                            children: [
                              e.jsx("span", {
                                className:
                                  "text-xs font-medium text-slate-700 dark:text-zinc-300",
                                children: "Shift flags",
                              }),
                              e.jsxs("div", {
                                className:
                                  "flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium",
                                children: [
                                  e.jsx("div", {
                                    className: "flex items-center gap-0.5",
                                    children: [1, 2, 3, 4, 5, 6].map((j) =>
                                      e.jsx(
                                        "span",
                                        {
                                          className:
                                            "w-[3px] h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-400",
                                        },
                                        j,
                                      ),
                                    ),
                                  }),
                                  e.jsxs("span", {
                                    children: [u, "/", u, " online"],
                                  }),
                                ],
                              }),
                            ],
                          }),
                          e.jsxs("div", {
                            className: "my-3 flex items-baseline gap-1",
                            children: [
                              e.jsx("span", {
                                className:
                                  "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                                children: l.lateEmployees,
                              }),
                              e.jsx("span", {
                                className:
                                  "text-xs text-slate-500 dark:text-zinc-400 mr-2.5 font-normal",
                                children: "late",
                              }),
                              e.jsx("span", {
                                className:
                                  "text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums",
                                children: l.absentEmployees,
                              }),
                              e.jsx("span", {
                                className:
                                  "text-xs text-slate-500 dark:text-zinc-400 font-normal",
                                children: "unpunched",
                              }),
                            ],
                          }),
                          e.jsx("p", {
                            className:
                              "text-xs text-slate-400 dark:text-zinc-500 mb-4",
                            children: "Biometric, all branches",
                          }),
                        ],
                      }),
                      e.jsx("button", {
                        onClick: () => b("late"),
                        className:
                          "text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:underline cursor-pointer transition-colors text-left w-fit mt-auto",
                        children: "View flags",
                      }),
                    ],
                  }),
                ],
              }),
            }),
          ],
        }),
        e.jsx(Ce, {
          isOpen: _ !== null,
          onClose: () => S(null),
          metrics: l,
          initialTab: _ || "late",
          onViewEmployeeDetail: oe,
          onNavigateTab: n,
        }),
      ],
    });
  },
);
Ee.displayName = "WorkforceOverview";
const jt = () => {
  var pe, ue, be, fe, ge, je;
  const {
      setActiveTab: l,
      setModalState: u,
      showToast: E,
      employees: A = [],
      viewEmployeeDetail: D,
      leaveRequests: X = [],
    } = Le(),
    { data: oe = [] } = Te(),
    { data: n = [] } = Fe(),
    { data: v = [] } = Ie(),
    { data: _ = [] } = He(),
    { data: S } = Ue(),
    { data: B = [] } = Be(),
    { data: d } = Ve(),
    { data: a } = We(),
    M = B.length > 0 ? B : X,
    [o, m] = p.useState("overview"),
    [b, f] = p.useState(null),
    [h, V] = p.useState(""),
    [g, j] = p.useState("all"),
    [Z, ee] = p.useState([]),
    [Ae, De] = p.useState([
      {
        id: "task-1",
        title: "Review executive leave approvals",
        subtitle: "Riddhi Yogesh Puranik • 2 days Casual Leave requested",
        priority: "High",
        due: "Due Today",
        completed: !1,
        tab: "leaves",
      },
      {
        id: "task-2",
        title: "Sign off Daily Activity Reports (DAR)",
        subtitle: "Dispatch & Operations shift reports submitted for review",
        priority: "Medium",
        due: "Due Today",
        completed: !1,
        tab: "dar",
      },
      {
        id: "task-3",
        title: "Verify biometric cloud sync nodes",
        subtitle: "All 6 branch database synchronization heartbeat confirmed",
        priority: "Low",
        due: "Online",
        completed: !0,
        tab: "integrations",
      },
      {
        id: "task-4",
        title: "September 2026 CTC disbursement run",
        subtitle: "Pre-audit salary sheets ready for executive authorization",
        priority: "High",
        due: "Due Sep 30",
        completed: !1,
        tab: "payroll",
      },
    ]),
    ce = (t) => {
      De((s) =>
        s.map((r) => (r.id === t ? { ...r, completed: !r.completed } : r)),
      );
    },
    y = p.useMemo(() => {
      const t = v.length > 0 ? v : A.length > 0 ? A : ye;
      return Qe(t, _, S, M);
    }, [v, A, _, S, M]),
    W = () => {
      const t = `employee_code,name,email,password,role_name,department,designation,branch,phone,reporting_manager
12,Ronak Rajeshbhai Chavda,chavadaronak51446@gmail.com,Admin@123456,employee,ACCOUNT,SR EXECUTIVE,Head Office,9328556598,Raviraj Mandaliya
2002,Niraj Yadav,ny21734@gmail.com,Admin@123456,employee,DISPATCH,OFFICE EXECUTIVE,Indore,7804085840,Rathod Aavesh Sazidbhai
8,Deshani Nikunj Ashokbhai,nikunjdesani24@gmail.com,Admin@123456,department_manager,PURCHASE,MANAGER,Head Office,8849340002,Ghanshyambhai Chovatiya
1045,Riddhi Yogesh Puranik,career@cmkindia.com,Admin@123456,hr_manager,HR _ADMIN,EXECUTIVE,Head Office,7016204847,Ghanshyambhai Chovatiya
2,Malaviya Nitinkumar Vishnubhai,nitinmalaviya3303@gmail.com,Admin@123456,department_manager,PRODUCTION,OPERATION HEAD,Head Office,8758290396,Ghanshyambhai Chovatiya`,
        s = new Blob([t], { type: "text/csv;charset=utf-8;" }),
        r = URL.createObjectURL(s),
        i = document.createElement("a");
      ((i.href = r),
        i.setAttribute("download", "hrms_workforce_import_template.csv"),
        document.body.appendChild(i),
        i.click(),
        document.body.removeChild(i),
        URL.revokeObjectURL(r),
        E("Downloaded sample workforce template (.CSV)"));
    },
    Se = [
      {
        id: "dept-prod",
        name: "PRODUCTION",
        code: "PROD",
        hod: "Malaviya Nitinkumar Vishnubhai",
        membersCount: 52,
      },
      {
        id: "dept-sales",
        name: "SALES_MARKETING",
        code: "SALES",
        hod: "Daxini Charmi Bharatbhai",
        membersCount: 25,
      },
      {
        id: "dept-disp",
        name: "DISPATCH",
        code: "DISPATCH",
        hod: "Rathod Aavesh Sazidbhai",
        membersCount: 9,
      },
      {
        id: "dept-acc",
        name: "ACCOUNT",
        code: "ACCOUNT",
        hod: "Raviraj Mandaliya",
        membersCount: 4,
      },
      {
        id: "dept-mgmt",
        name: "MANAGEMENT",
        code: "MGMT",
        hod: "Ghanshyambhai Chovatiya",
        membersCount: 4,
      },
      {
        id: "dept-qcqa",
        name: "QC_QA",
        code: "QCQA",
        hod: "Jayeshkumar Premajibhai Chaudhari",
        membersCount: 3,
      },
      {
        id: "dept-hr",
        name: "HR _ADMIN",
        code: "HRADMIN",
        hod: "Riddhi Yogesh Puranik",
        membersCount: 3,
      },
      {
        id: "dept-purch",
        name: "PURCHASE",
        code: "PURCH",
        hod: "Deshani Nikunj Ashokbhai",
        membersCount: 2,
      },
      {
        id: "dept-store",
        name: "STORE",
        code: "STORE",
        hod: "Babariya Vipul Babubhai",
        membersCount: 2,
      },
      {
        id: "dept-rnd",
        name: "R&D",
        code: "RND",
        hod: "Research Lead",
        membersCount: 4,
      },
      {
        id: "dept-ops",
        name: "OPERATIONS",
        code: "OPS",
        hod: "Operations Head",
        membersCount: 3,
      },
    ],
    te =
      (pe = a == null ? void 0 : a.departments) != null &&
      pe.list &&
      a.departments.list.length > 0
        ? a.departments.list
        : n.length > 0
          ? n
          : Se,
    Me =
      ((ue = a == null ? void 0 : a.departments) == null ? void 0 : ue.total) ||
      te.reduce((t, s) => t + (s.membersCount || 0), 0) ||
      1,
    Re = ye.map((t) => ({
      id: t.id,
      name: t.name,
      email: t.email,
      role_name: t.role,
      role_display:
        t.role === "super_admin"
          ? "Super Admin"
          : t.role === "hr_manager"
            ? "HR Manager"
            : t.role === "department_manager"
              ? "Dept Manager"
              : "Employee",
      department: t.department || "General",
      designation: t.designation || "Staff",
      employee_code: t.employee_code,
      status: t.status || "active",
      avatar: t.avatar,
      phone: t.phone,
      branch: t.branch || "Head Office",
      created_at: "2026-08-19",
    })),
    G = v.length > 0 ? v : Re,
    w = p.useMemo(
      () =>
        G.filter((t) => {
          var N, K, ke, Ne, ve;
          const s = h.toLowerCase().trim(),
            r =
              !s ||
              ((N = t.name) == null ? void 0 : N.toLowerCase().includes(s)) ||
              ((K = t.email) == null ? void 0 : K.toLowerCase().includes(s)) ||
              ((ke = t.department) == null
                ? void 0
                : ke.toLowerCase().includes(s)) ||
              ((Ne = t.designation) == null
                ? void 0
                : Ne.toLowerCase().includes(s)) ||
              ((ve = t.employee_code) == null
                ? void 0
                : ve.toLowerCase().includes(s)),
            i = g === "all" || t.role_name === g || t.role === g;
          return r && i;
        }),
      [G, h, g],
    ),
    Pe = () => {
      Z.length === w.length ? ee([]) : ee(w.map((t) => t.id));
    },
    Oe = (t) => {
      ee((s) => (s.includes(t) ? s.filter((r) => r !== t) : [...s, t]));
    },
    R = y.totalEmployees || 111,
    se = y.presentEmployees || 55,
    ae = y.lateEmployees || 4,
    xe = y.onLeaveEmployees || 0,
    me = y.absentEmployees || 52,
    _e = R > 0 ? Math.round((se / R) * 100) : 50,
    $ = R,
    le = (t) => {
      var r;
      const s =
        (r = a == null ? void 0 : a.departments) == null ? void 0 : r.list;
      return !s || s.length === 0
        ? null
        : s
            .filter((i) =>
              t.some(
                (N) =>
                  (i.code || "").toUpperCase().includes(N) ||
                  (i.name || "").toUpperCase().includes(N),
              ),
            )
            .reduce((i, N) => i + (N.membersCount || 0), 0);
    },
    L = le(["PROD"]) ?? 52,
    T = le(["SALES"]) ?? 25,
    F = le(["DISP"]) ?? 9,
    Q = Math.max(0, $ - L - T - F),
    I = 42,
    c = 2 * Math.PI * I,
    P = L / $,
    H = T / $,
    q = F / $,
    re = Q / $,
    O = 38,
    x = 2 * Math.PI * O,
    ne = R,
    k = se / ne,
    z = ae / ne,
    C = (xe || 0) / ne,
    U = Math.max(0, 1 - k - z - C),
    he = p.useMemo(() => {
      var s;
      if (
        typeof ((s = a == null ? void 0 : a.leaves) == null
          ? void 0
          : s.pending) == "number"
      )
        return a.leaves.pending;
      const t = M.filter((r) =>
        ["pending", "pending_manager", "pending_hr"].includes(r.status),
      );
      return t.length > 0 ? t.length : 3;
    }, [a, M]);
  return (
    `${he}`,
    qe,
    Ke,
    Y,
    `${ae}${me}`,
    Ye,
    `${(d == null ? void 0 : d.enrolledCount) ?? 26}`,
    `${(d == null ? void 0 : d.unenrolledCount) ?? 94}`,
    ie,
    `${(d == null ? void 0 : d.enrollmentRate) ?? 22}`,
    e.jsxs("div", {
      className:
        "space-y-6 max-w-[1440px] mx-auto pb-12 font-sans select-none text-slate-900 dark:text-zinc-100",
      children: [
        e.jsxs("div", {
          className: "grid grid-cols-1 lg:grid-cols-12 gap-5",
          children: [
            e.jsxs("div", {
              className:
                "lg:col-span-8 rounded-[28px] p-7 sm:p-8 relative overflow-hidden shadow-sm flex flex-col justify-between min-h-[250px] text-white",
              style: {
                background:
                  "linear-gradient(135deg, #0284C7 0%, #0369A1 50%, #075985 100%)",
              },
              children: [
                e.jsx("div", {
                  className:
                    "absolute right-0 bottom-0 pointer-events-none opacity-20",
                  children: e.jsxs("svg", {
                    width: "260",
                    height: "220",
                    viewBox: "0 0 260 220",
                    fill: "none",
                    children: [
                      e.jsx("circle", {
                        cx: "200",
                        cy: "180",
                        r: "120",
                        stroke: "currentColor",
                        strokeWidth: "16",
                      }),
                      e.jsx("circle", {
                        cx: "200",
                        cy: "180",
                        r: "170",
                        stroke: "currentColor",
                        strokeWidth: "10",
                      }),
                    ],
                  }),
                }),
                e.jsxs("div", {
                  className: "z-10",
                  children: [
                    e.jsxs("div", {
                      className:
                        "flex items-center justify-between gap-2 flex-wrap",
                      children: [
                        e.jsx("span", {
                          className:
                            "text-[11px] font-black uppercase tracking-widest bg-[#111214] text-white px-3 py-1 rounded-full shadow-xs",
                          children: "SUPER ADMIN COMMAND CENTER",
                        }),
                        e.jsxs("span", {
                          className:
                            "text-xs font-semibold opacity-90 flex items-center gap-1.5",
                          children: [
                            e.jsx("span", {
                              className:
                                "w-2 h-2 rounded-full bg-white animate-pulse",
                            }),
                            "Enterprise Production Node v2.6",
                          ],
                        }),
                      ],
                    }),
                    e.jsx("div", {
                      className: "mt-4",
                      children: e.jsx("h1", {
                        className:
                          "text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight",
                        children: "Enterprise Global Governance & Workforce",
                      }),
                    }),
                  ],
                }),
                e.jsxs("div", {
                  className: "flex flex-wrap items-center gap-2.5 mt-6 z-10",
                  children: [
                    e.jsxs("button", {
                      onClick: () => u((t) => ({ ...t, addEmployee: !0 })),
                      className:
                        "py-2.5 px-4 sm:px-5 rounded-full bg-[#111214] hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer",
                      children: [
                        e.jsx(Y, { className: "w-4 h-4 text-[#A3E635]" }),
                        e.jsx("span", {
                          children: "Add Employee (UI / Bulk Excel)",
                        }),
                      ],
                    }),
                    e.jsxs("button", {
                      onClick: W,
                      className:
                        "py-2.5 px-4 rounded-full bg-white/95 hover:bg-white text-[#111214] font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer",
                      title: "Download Pre-written Sample Format File (.CSV)",
                      children: [
                        e.jsx(J, { className: "w-3.5 h-3.5" }),
                        e.jsx("span", { children: "Download Format File" }),
                      ],
                    }),
                    e.jsxs("button", {
                      onClick: () => u((t) => ({ ...t, createDepartment: !0 })),
                      className:
                        "py-2.5 px-4 rounded-full bg-white/30 hover:bg-white/40 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer",
                      children: [
                        e.jsx(de, { className: "w-3.5 h-3.5" }),
                        e.jsx("span", { children: "+ New Department" }),
                      ],
                    }),
                    e.jsxs("button", {
                      onClick: () => l("face_auth"),
                      className:
                        "py-2.5 px-4 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer",
                      title:
                        "View face-kiosk app enrolled employees and captured photos",
                      children: [
                        e.jsx(ie, { className: "w-3.5 h-3.5" }),
                        e.jsx("span", { children: "Face-Kiosk Biometrics" }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            e.jsxs("div", {
              className:
                "lg:col-span-4 bg-white dark:bg-zinc-900 rounded-[28px] border border-slate-200/90 dark:border-zinc-800 p-6 shadow-2xs flex flex-col justify-between",
              children: [
                e.jsxs("div", {
                  className: "flex items-center justify-between mb-2",
                  children: [
                    e.jsx("h3", {
                      className:
                        "text-sm font-bold text-slate-900 dark:text-white",
                      children: "Workforce by Department",
                    }),
                    e.jsxs("button", {
                      onClick: W,
                      className:
                        "text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:text-slate-900 border border-slate-200 dark:border-zinc-700 px-2.5 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1",
                      children: [
                        e.jsx(J, { className: "w-3 h-3" }),
                        e.jsx("span", { children: "Export" }),
                      ],
                    }),
                  ],
                }),
                e.jsx("div", {
                  className: "my-3 flex items-center justify-center relative",
                  children: e.jsxs("div", {
                    className:
                      "relative w-44 h-44 flex items-center justify-center",
                    children: [
                      e.jsxs("svg", {
                        className: "w-44 h-44 -rotate-90",
                        viewBox: "0 0 100 100",
                        children: [
                          e.jsx("circle", {
                            cx: "50",
                            cy: "50",
                            r: I,
                            fill: "none",
                            stroke: "#3B82F6",
                            strokeWidth: "13",
                            strokeDasharray: `${c * P} ${c * (1 - P)}`,
                            strokeDashoffset: "0",
                            className: "transition-all duration-300",
                            children: e.jsx("title", {
                              children: `Production: ${L} staff (${Math.round(P * 100)}%)`,
                            }),
                          }),
                          e.jsx("circle", {
                            cx: "50",
                            cy: "50",
                            r: I,
                            fill: "none",
                            stroke: "#0D9488",
                            strokeWidth: "13",
                            strokeDasharray: `${c * H} ${c * (1 - H)}`,
                            strokeDashoffset: -c * P,
                            className: "transition-all duration-300",
                            children: e.jsx("title", {
                              children: `Sales: ${T} staff (${Math.round(H * 100)}%)`,
                            }),
                          }),
                          e.jsx("circle", {
                            cx: "50",
                            cy: "50",
                            r: I,
                            fill: "none",
                            stroke: "#F59E0B",
                            strokeWidth: "13",
                            strokeDasharray: `${c * q} ${c * (1 - q)}`,
                            strokeDashoffset: -c * (P + H),
                            className: "transition-all duration-300",
                            children: e.jsx("title", {
                              children: `Dispatch: ${F} staff (${Math.round(q * 100)}%)`,
                            }),
                          }),
                          e.jsx("circle", {
                            cx: "50",
                            cy: "50",
                            r: I,
                            fill: "none",
                            stroke: "#94A3B8",
                            strokeWidth: "13",
                            strokeDasharray: `${c * re} ${c * (1 - re)}`,
                            strokeDashoffset: -c * (P + H + q),
                            className: "transition-all duration-300",
                            children: e.jsx("title", {
                              children: `Other: ${Q} staff (${Math.round(re * 100)}%)`,
                            }),
                          }),
                        ],
                      }),
                      e.jsxs("div", {
                        className:
                          "absolute flex flex-col items-center justify-center",
                        children: [
                          e.jsx("span", {
                            className:
                              "text-2xl font-bold text-slate-900 dark:text-white leading-none tabular-nums",
                            children: R,
                          }),
                          e.jsx("span", {
                            className:
                              "text-[11px] text-slate-400 font-medium uppercase mt-1 tracking-wider",
                            children: "Staff",
                          }),
                        ],
                      }),
                    ],
                  }),
                }),
                e.jsxs("div", {
                  className:
                    "grid grid-cols-4 gap-1.5 pt-3 border-t border-slate-100 dark:border-zinc-800 text-center",
                  children: [
                    e.jsxs("div", {
                      title: `Production: ${L} staff`,
                      children: [
                        e.jsxs("div", {
                          className:
                            "flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400 font-bold uppercase tracking-wider",
                          children: [
                            e.jsx("span", {
                              className:
                                "w-2 h-2 rounded-full bg-[#3B82F6] shrink-0",
                            }),
                            e.jsx("span", { children: "PROD" }),
                          ],
                        }),
                        e.jsx("p", {
                          className:
                            "text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums",
                          children: L,
                        }),
                      ],
                    }),
                    e.jsxs("div", {
                      title: `Sales: ${T} staff`,
                      children: [
                        e.jsxs("div", {
                          className:
                            "flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400 font-bold uppercase tracking-wider",
                          children: [
                            e.jsx("span", {
                              className:
                                "w-2 h-2 rounded-full bg-[#0D9488] shrink-0",
                            }),
                            e.jsx("span", { children: "SALES" }),
                          ],
                        }),
                        e.jsx("p", {
                          className:
                            "text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums",
                          children: T,
                        }),
                      ],
                    }),
                    e.jsxs("div", {
                      title: `Dispatch: ${F} staff`,
                      children: [
                        e.jsxs("div", {
                          className:
                            "flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400 font-bold uppercase tracking-wider",
                          children: [
                            e.jsx("span", {
                              className:
                                "w-2 h-2 rounded-full bg-[#F59E0B] shrink-0",
                            }),
                            e.jsx("span", { children: "DISP" }),
                          ],
                        }),
                        e.jsx("p", {
                          className:
                            "text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums",
                          children: F,
                        }),
                      ],
                    }),
                    e.jsxs("div", {
                      title: `Other: ${Q} staff`,
                      children: [
                        e.jsxs("div", {
                          className:
                            "flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400 font-bold uppercase tracking-wider",
                          children: [
                            e.jsx("span", {
                              className:
                                "w-2 h-2 rounded-full bg-[#94A3B8] shrink-0",
                            }),
                            e.jsx("span", { children: "OTHER" }),
                          ],
                        }),
                        e.jsx("p", {
                          className:
                            "text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums",
                          children: Q,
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
            "flex items-center gap-2 p-1.5 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl shadow-2xs overflow-x-auto",
          children: [
            e.jsxs("button", {
              onClick: () => m("overview"),
              className: `py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer ${o === "overview" ? "bg-[#111214] text-white shadow-xs" : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800"}`,
              children: [
                e.jsx(Je, { className: "w-3.5 h-3.5" }),
                e.jsx("span", { children: "Executive Governance" }),
              ],
            }),
            e.jsxs("button", {
              onClick: () => m("employees"),
              className: `py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer ${o === "employees" ? "bg-[#111214] text-white shadow-xs" : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800"}`,
              children: [
                e.jsx(Xe, { className: "w-3.5 h-3.5" }),
                e.jsx("span", { children: "Employee Directory & Bulk Add" }),
                e.jsx("span", {
                  className:
                    "text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-sky-500 text-white tabular-nums",
                  children: R,
                }),
              ],
            }),
            e.jsxs("button", {
              onClick: () => m("hierarchy"),
              className: `py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer ${o === "hierarchy" ? "bg-[#111214] text-white shadow-xs" : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800"}`,
              children: [
                e.jsx(Ze, { className: "w-3.5 h-3.5" }),
                e.jsx("span", { children: "Org Hierarchy Tree" }),
              ],
            }),
            e.jsxs("button", {
              onClick: () => m("departments"),
              className: `py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer ${o === "departments" ? "bg-[#111214] text-white shadow-xs" : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800"}`,
              children: [
                e.jsx(de, { className: "w-3.5 h-3.5" }),
                e.jsx("span", { children: "Departments Management" }),
                e.jsx("span", {
                  className:
                    "text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-200 tabular-nums",
                  children: te.length,
                }),
              ],
            }),
            e.jsxs("button", {
              onClick: () => l("face_auth"),
              className:
                "py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-emerald-500/20",
              title: "Face-Kiosk app enrolled vs unenrolled employees",
              children: [
                e.jsx(ie, { className: "w-3.5 h-3.5" }),
                e.jsx("span", { children: "Face-Kiosk Biometrics" }),
                e.jsxs("span", {
                  className:
                    "text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-500 text-white tabular-nums",
                  children: [
                    (d == null ? void 0 : d.enrolledCount) ?? 26,
                    " Enrolled",
                  ],
                }),
              ],
            }),
          ],
        }),
        o === "overview" &&
          e.jsxs("div", {
            className: "space-y-6",
            children: [
              e.jsx(Ee, {
                metrics: y,
                branchCount:
                  ((be = a == null ? void 0 : a.branches) == null
                    ? void 0
                    : be.count) ?? 6,
                pendingLeavesCount: he,
                monthlyCTC:
                  ((fe = a == null ? void 0 : a.payroll) == null
                    ? void 0
                    : fe.totalGrossFormatted) ?? "₹1.84 crore",
                ctcPeriod:
                  ((ge = a == null ? void 0 : a.payroll) == null
                    ? void 0
                    : ge.period) ?? "Sep run · 30 Sep",
                newJoinersCount:
                  ((je = a == null ? void 0 : a.newJoiners) == null
                    ? void 0
                    : je.thisMonth) ?? 6,
                onViewEmployeeDetail: D,
                onNavigateTab: (t) => {
                  t === "employees" ? m("employees") : l(t);
                },
                onViewAllStaff: () => m("employees"),
              }),
              e.jsxs("div", {
                className: "grid grid-cols-1 lg:grid-cols-2 gap-5",
                children: [
                  e.jsxs("div", {
                    className:
                      "bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-xl p-5 shadow-2xs flex flex-col justify-between",
                    children: [
                      e.jsxs("div", {
                        className: "flex items-center justify-between mb-3",
                        children: [
                          e.jsxs("div", {
                            className: "flex items-center gap-1.5",
                            children: [
                              e.jsx("h3", {
                                className:
                                  "text-sm font-bold text-slate-900 dark:text-white",
                                children: "Executive Governance Tasks",
                              }),
                              e.jsx(we, {
                                className: "w-3.5 h-3.5 text-slate-400",
                              }),
                            ],
                          }),
                          e.jsxs("button", {
                            onClick: () => u((t) => ({ ...t, createTask: !0 })),
                            className:
                              "text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:text-slate-900 flex items-center gap-1 cursor-pointer transition-colors",
                            children: [
                              e.jsx(et, { className: "w-3.5 h-3.5" }),
                              e.jsx("span", { children: "Add Task" }),
                            ],
                          }),
                        ],
                      }),
                      e.jsx("div", {
                        className: "space-y-2.5 my-1",
                        children: Ae.map((t) =>
                          e.jsxs(
                            "div",
                            {
                              onClick: () => ce(t.id),
                              className:
                                "p-3 rounded-lg border border-slate-200/80 dark:border-zinc-800 hover:bg-slate-50/80 dark:hover:bg-zinc-800/50 transition-colors flex items-start gap-3 cursor-pointer",
                              children: [
                                e.jsx("input", {
                                  type: "checkbox",
                                  checked: t.completed,
                                  onChange: () => ce(t.id),
                                  onClick: (s) => s.stopPropagation(),
                                  className:
                                    "w-4 h-4 mt-0.5 rounded accent-slate-900 cursor-pointer shrink-0",
                                }),
                                e.jsxs("div", {
                                  className: "min-w-0 flex-1",
                                  children: [
                                    e.jsx("p", {
                                      className: `text-xs font-bold leading-tight truncate ${t.completed ? "line-through text-slate-400" : "text-slate-900 dark:text-white"}`,
                                      children: t.title,
                                    }),
                                    e.jsx("p", {
                                      className:
                                        "text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5",
                                      children: t.subtitle,
                                    }),
                                    e.jsxs("div", {
                                      className: "flex items-center gap-2 mt-2",
                                      children: [
                                        e.jsx("span", {
                                          className: `text-[10px] font-bold px-2 py-0.5 rounded ${t.priority === "High" ? "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400" : t.priority === "Medium" ? "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"}`,
                                          children: t.priority,
                                        }),
                                        e.jsx("span", {
                                          className:
                                            "text-[10px] text-slate-400 font-medium",
                                          children: t.due,
                                        }),
                                      ],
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
                  e.jsxs("div", {
                    className:
                      "bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-xl p-5 shadow-2xs flex flex-col justify-between",
                    children: [
                      e.jsxs("div", {
                        className: "flex items-center justify-between mb-3",
                        children: [
                          e.jsxs("div", {
                            className: "flex items-center gap-1.5",
                            children: [
                              e.jsx("h3", {
                                className:
                                  "text-sm font-bold text-slate-900 dark:text-white",
                                children: "Attendance & Shift Pipeline",
                              }),
                              e.jsx(we, {
                                className: "w-3.5 h-3.5 text-slate-400",
                              }),
                            ],
                          }),
                          e.jsx("button", {
                            onClick: () => f("total"),
                            className:
                              "text-xs text-slate-500 hover:text-slate-800 transition-colors",
                            children: "View Details",
                          }),
                        ],
                      }),
                      e.jsxs("div", {
                        className: "flex flex-col items-center",
                        children: [
                          e.jsxs("div", {
                            className:
                              "relative w-36 h-36 my-2 flex items-center justify-center",
                            children: [
                              e.jsxs("svg", {
                                className: "w-36 h-36 -rotate-90",
                                viewBox: "0 0 100 100",
                                children: [
                                  e.jsx("circle", {
                                    cx: "50",
                                    cy: "50",
                                    r: O,
                                    fill: "none",
                                    stroke: "currentColor",
                                    className:
                                      "text-slate-100 dark:text-zinc-800",
                                    strokeWidth: "11",
                                  }),
                                  e.jsx("circle", {
                                    cx: "50",
                                    cy: "50",
                                    r: O,
                                    fill: "none",
                                    stroke: "#10B981",
                                    strokeWidth: "11",
                                    strokeDasharray: `${x * k} ${x * (1 - k)}`,
                                    strokeDashoffset: "0",
                                  }),
                                  e.jsx("circle", {
                                    cx: "50",
                                    cy: "50",
                                    r: O,
                                    fill: "none",
                                    stroke: "#F59E0B",
                                    strokeWidth: "11",
                                    strokeDasharray: `${x * z} ${x * (1 - z)}`,
                                    strokeDashoffset: -x * k,
                                  }),
                                  e.jsx("circle", {
                                    cx: "50",
                                    cy: "50",
                                    r: O,
                                    fill: "none",
                                    stroke: "#0EA5E9",
                                    strokeWidth: "11",
                                    strokeDasharray: `${x * C} ${x * (1 - C)}`,
                                    strokeDashoffset: -x * (k + z),
                                  }),
                                  e.jsx("circle", {
                                    cx: "50",
                                    cy: "50",
                                    r: O,
                                    fill: "none",
                                    stroke: "#F43F5E",
                                    strokeWidth: "11",
                                    strokeDasharray: `${x * U} ${x * (1 - U)}`,
                                    strokeDashoffset: -x * (k + z + C),
                                  }),
                                ],
                              }),
                              e.jsxs("div", {
                                className:
                                  "absolute flex flex-col items-center justify-center text-center",
                                children: [
                                  e.jsxs("span", {
                                    className:
                                      "text-2xl font-black text-slate-900 dark:text-white leading-none tabular-nums",
                                    children: [_e, "%"],
                                  }),
                                  e.jsx("span", {
                                    className:
                                      "text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1",
                                    children: "On-Time",
                                  }),
                                ],
                              }),
                            ],
                          }),
                          e.jsxs("div", {
                            className:
                              "w-full space-y-2.5 mt-2 pt-3 border-t border-slate-100 dark:border-zinc-800",
                            children: [
                              e.jsxs("div", {
                                onClick: () => f("present"),
                                className:
                                  "flex items-center justify-between text-xs cursor-pointer group p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors",
                                children: [
                                  e.jsxs("div", {
                                    className: "flex items-center gap-2",
                                    children: [
                                      e.jsx("span", {
                                        className:
                                          "w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0",
                                      }),
                                      e.jsxs("div", {
                                        children: [
                                          e.jsx("p", {
                                            className:
                                              "font-semibold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors",
                                            children: "Present On-Time",
                                          }),
                                          e.jsxs("p", {
                                            className:
                                              "text-[10px] text-slate-400",
                                            children: [
                                              se,
                                              " staff • ",
                                              Math.round(k * 100),
                                              "% On-Time",
                                            ],
                                          }),
                                        ],
                                      }),
                                    ],
                                  }),
                                  e.jsxs("div", {
                                    className: "flex items-center gap-2 w-28",
                                    children: [
                                      e.jsx("div", {
                                        className:
                                          "flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden",
                                        children: e.jsx("div", {
                                          className:
                                            "h-full bg-emerald-500 rounded-full",
                                          style: {
                                            width: `${Math.round(k * 100)}%`,
                                          },
                                        }),
                                      }),
                                      e.jsxs("span", {
                                        className:
                                          "text-[11px] font-bold text-slate-500 dark:text-zinc-400 w-8 text-right tabular-nums",
                                        children: [Math.round(k * 100), "%"],
                                      }),
                                    ],
                                  }),
                                ],
                              }),
                              e.jsxs("div", {
                                onClick: () => f("late"),
                                className:
                                  "flex items-center justify-between text-xs cursor-pointer group p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors",
                                children: [
                                  e.jsxs("div", {
                                    className: "flex items-center gap-2",
                                    children: [
                                      e.jsx("span", {
                                        className:
                                          "w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0",
                                      }),
                                      e.jsxs("div", {
                                        children: [
                                          e.jsx("p", {
                                            className:
                                              "font-semibold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors",
                                            children: "Late Arrivals",
                                          }),
                                          e.jsxs("p", {
                                            className:
                                              "text-[10px] text-slate-400",
                                            children: [
                                              ae,
                                              " staff • After 09:30 AM",
                                            ],
                                          }),
                                        ],
                                      }),
                                    ],
                                  }),
                                  e.jsxs("div", {
                                    className: "flex items-center gap-2 w-28",
                                    children: [
                                      e.jsx("div", {
                                        className:
                                          "flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden",
                                        children: e.jsx("div", {
                                          className:
                                            "h-full bg-amber-500 rounded-full",
                                          style: {
                                            width: `${Math.max(5, Math.round(z * 100))}%`,
                                          },
                                        }),
                                      }),
                                      e.jsxs("span", {
                                        className:
                                          "text-[11px] font-bold text-slate-500 dark:text-zinc-400 w-8 text-right tabular-nums",
                                        children: [(z * 100).toFixed(1), "%"],
                                      }),
                                    ],
                                  }),
                                ],
                              }),
                              e.jsxs("div", {
                                onClick: () => f("on_leave"),
                                className:
                                  "flex items-center justify-between text-xs cursor-pointer group p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors",
                                children: [
                                  e.jsxs("div", {
                                    className: "flex items-center gap-2",
                                    children: [
                                      e.jsx("span", {
                                        className:
                                          "w-2.5 h-2.5 rounded-full bg-sky-500 shrink-0",
                                      }),
                                      e.jsxs("div", {
                                        children: [
                                          e.jsx("p", {
                                            className:
                                              "font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors",
                                            children: "Approved Leaves",
                                          }),
                                          e.jsxs("p", {
                                            className:
                                              "text-[10px] text-slate-400",
                                            children: [
                                              xe,
                                              " staff • ",
                                              (C * 100).toFixed(1),
                                              "% Off",
                                            ],
                                          }),
                                        ],
                                      }),
                                    ],
                                  }),
                                  e.jsxs("div", {
                                    className: "flex items-center gap-2 w-28",
                                    children: [
                                      e.jsx("div", {
                                        className:
                                          "flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden",
                                        children: e.jsx("div", {
                                          className:
                                            "h-full bg-sky-500 rounded-full",
                                          style: {
                                            width: `${Math.round(C * 100)}%`,
                                          },
                                        }),
                                      }),
                                      e.jsxs("span", {
                                        className:
                                          "text-[11px] font-bold text-slate-500 dark:text-zinc-400 w-8 text-right tabular-nums",
                                        children: [(C * 100).toFixed(0), "%"],
                                      }),
                                    ],
                                  }),
                                ],
                              }),
                              e.jsxs("div", {
                                onClick: () => f("absent"),
                                className:
                                  "flex items-center justify-between text-xs cursor-pointer group p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors",
                                children: [
                                  e.jsxs("div", {
                                    className: "flex items-center gap-2",
                                    children: [
                                      e.jsx("span", {
                                        className:
                                          "w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0",
                                      }),
                                      e.jsxs("div", {
                                        children: [
                                          e.jsx("p", {
                                            className:
                                              "font-semibold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors",
                                            children: "Absent / Unpunched",
                                          }),
                                          e.jsxs("p", {
                                            className:
                                              "text-[10px] text-slate-400",
                                            children: [
                                              me,
                                              " staff • ",
                                              (U * 100).toFixed(1),
                                              "% Off",
                                            ],
                                          }),
                                        ],
                                      }),
                                    ],
                                  }),
                                  e.jsxs("div", {
                                    className: "flex items-center gap-2 w-28",
                                    children: [
                                      e.jsx("div", {
                                        className:
                                          "flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden",
                                        children: e.jsx("div", {
                                          className:
                                            "h-full bg-rose-500 rounded-full",
                                          style: {
                                            width: `${Math.round(U * 100)}%`,
                                          },
                                        }),
                                      }),
                                      e.jsxs("span", {
                                        className:
                                          "text-[11px] font-bold text-slate-500 dark:text-zinc-400 w-8 text-right tabular-nums",
                                        children: [Math.round(U * 100), "%"],
                                      }),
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
                ],
              }),
              e.jsxs("div", {
                className:
                  "bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-xl p-5 shadow-2xs space-y-4",
                children: [
                  e.jsxs("div", {
                    className:
                      "flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                    children: [
                      e.jsxs("div", {
                        children: [
                          e.jsx("h3", {
                            className:
                              "text-base font-bold text-slate-900 dark:text-white tracking-tight",
                            children: "Workforce Employee Directory",
                          }),
                          e.jsx("p", {
                            className:
                              "text-xs text-slate-500 dark:text-zinc-400",
                            children:
                              "Showing active personnel roster, departments, and credentials",
                          }),
                        ],
                      }),
                      e.jsxs("div", {
                        className: "flex items-center gap-2",
                        children: [
                          e.jsxs("button", {
                            onClick: W,
                            className:
                              "h-8 px-3 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-slate-800 dark:text-zinc-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer",
                            children: [
                              e.jsx(J, { className: "w-3.5 h-3.5" }),
                              e.jsx("span", {
                                children: "Download Format (.CSV)",
                              }),
                            ],
                          }),
                          e.jsxs("button", {
                            onClick: () =>
                              u((t) => ({ ...t, addEmployee: !0 })),
                            className:
                              "h-8 px-3.5 bg-[#111214] hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer",
                            children: [
                              e.jsx(Y, {
                                className: "w-3.5 h-3.5 text-[#A3E635]",
                              }),
                              e.jsx("span", { children: "Add Employee" }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                  e.jsx("div", {
                    className:
                      "flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1",
                    children: e.jsxs("div", {
                      className: "flex items-center gap-2 flex-1 max-w-sm",
                      children: [
                        e.jsxs("div", {
                          className: "relative flex-1",
                          children: [
                            e.jsx(ze, {
                              className:
                                "w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400",
                            }),
                            e.jsx("input", {
                              type: "text",
                              value: h,
                              onChange: (t) => V(t.target.value),
                              placeholder:
                                "Search employee name, code, email, department...",
                              className:
                                "w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-slate-400 transition-all",
                            }),
                          ],
                        }),
                        e.jsxs("div", {
                          className: "relative",
                          children: [
                            e.jsxs("select", {
                              value: g,
                              onChange: (t) => j(t.target.value),
                              className:
                                "h-8 pl-8 pr-3 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-300 outline-none cursor-pointer",
                              children: [
                                e.jsx("option", {
                                  value: "all",
                                  children: "All Roles",
                                }),
                                e.jsx("option", {
                                  value: "super_admin",
                                  children: "Super Admin",
                                }),
                                e.jsx("option", {
                                  value: "hr_manager",
                                  children: "HR Manager",
                                }),
                                e.jsx("option", {
                                  value: "department_manager",
                                  children: "Dept Manager",
                                }),
                                e.jsx("option", {
                                  value: "employee",
                                  children: "Employee",
                                }),
                              ],
                            }),
                            e.jsx(tt, {
                              className:
                                "w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none",
                            }),
                          ],
                        }),
                      ],
                    }),
                  }),
                  e.jsx("div", {
                    className:
                      "overflow-x-auto border-t border-slate-100 dark:border-zinc-800",
                    children: e.jsxs("table", {
                      className: "w-full text-left text-xs",
                      children: [
                        e.jsx("thead", {
                          children: e.jsxs("tr", {
                            className:
                              "border-b border-slate-100 dark:border-zinc-800 text-slate-500 font-semibold",
                            children: [
                              e.jsx("th", {
                                className: "py-3 px-3 w-8",
                                children: e.jsx("input", {
                                  type: "checkbox",
                                  checked:
                                    Z.length === w.length && w.length > 0,
                                  onChange: Pe,
                                  className:
                                    "w-4 h-4 rounded accent-slate-900 cursor-pointer",
                                }),
                              }),
                              e.jsx("th", {
                                className: "py-3 px-3",
                                children: "Employee",
                              }),
                              e.jsx("th", {
                                className: "py-3 px-3",
                                children: "Code",
                              }),
                              e.jsx("th", {
                                className: "py-3 px-3",
                                children: "Department",
                              }),
                              e.jsx("th", {
                                className: "py-3 px-3",
                                children: "Designation",
                              }),
                              e.jsx("th", {
                                className: "py-3 px-3",
                                children: "Role",
                              }),
                              e.jsx("th", {
                                className: "py-3 px-3",
                                children: "Branch",
                              }),
                              e.jsx("th", {
                                className: "py-3 px-3",
                                children: "Status",
                              }),
                              e.jsx("th", {
                                className: "py-3 px-3 text-right",
                                children: "Actions",
                              }),
                            ],
                          }),
                        }),
                        e.jsx("tbody", {
                          className:
                            "divide-y divide-slate-100 dark:divide-zinc-800",
                          children: w.slice(0, 10).map((t, s) => {
                            const r = Z.includes(t.id),
                              i =
                                t.role_name === "super_admin" ||
                                t.role === "super_admin",
                              N =
                                t.role_name === "hr_manager" ||
                                t.role === "hr_manager",
                              K =
                                t.role_name === "department_manager" ||
                                t.role === "department_manager";
                            return e.jsxs(
                              "tr",
                              {
                                className: `h-14 transition-colors ${r ? "bg-slate-50/80 dark:bg-zinc-800/40" : "hover:bg-slate-50/60 dark:hover:bg-zinc-800/30"}`,
                                children: [
                                  e.jsx("td", {
                                    className: "py-3 px-3",
                                    children: e.jsx("input", {
                                      type: "checkbox",
                                      checked: r,
                                      onChange: () => Oe(t.id),
                                      className:
                                        "w-4 h-4 rounded accent-slate-900 cursor-pointer",
                                    }),
                                  }),
                                  e.jsx("td", {
                                    className: "py-3 px-3",
                                    children: e.jsxs("div", {
                                      className: "flex items-center gap-2.5",
                                      children: [
                                        e.jsx("img", {
                                          src:
                                            t.avatar ||
                                            "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
                                          alt: t.name,
                                          className:
                                            "w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-slate-200 dark:ring-zinc-700",
                                        }),
                                        e.jsxs("div", {
                                          className: "min-w-0",
                                          children: [
                                            e.jsx("p", {
                                              className:
                                                "font-bold text-slate-900 dark:text-white leading-tight truncate",
                                              children: t.name,
                                            }),
                                            e.jsx("p", {
                                              className:
                                                "text-[11px] text-slate-400 truncate mt-0.5",
                                              children: t.email,
                                            }),
                                          ],
                                        }),
                                      ],
                                    }),
                                  }),
                                  e.jsx("td", {
                                    className:
                                      "py-3 px-3 font-mono font-bold text-slate-700 dark:text-zinc-300 tabular-nums",
                                    children:
                                      t.employee_code || `EMP-${1e3 + s}`,
                                  }),
                                  e.jsx("td", {
                                    className:
                                      "py-3 px-3 font-medium text-slate-800 dark:text-zinc-200",
                                    children: t.department,
                                  }),
                                  e.jsx("td", {
                                    className:
                                      "py-3 px-3 text-slate-600 dark:text-zinc-400 font-medium",
                                    children: t.designation,
                                  }),
                                  e.jsx("td", {
                                    className: "py-3 px-3",
                                    children: e.jsx("span", {
                                      className: `text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${i ? "bg-[#111214] text-white" : N ? "bg-[#A3E635] text-[#111214]" : K ? "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300" : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"}`,
                                      children:
                                        t.role_display ||
                                        t.role_name ||
                                        "Employee",
                                    }),
                                  }),
                                  e.jsx("td", {
                                    className:
                                      "py-3 px-3 text-slate-500 font-medium",
                                    children: t.branch || "Head Office",
                                  }),
                                  e.jsx("td", {
                                    className: "py-3 px-3",
                                    children: e.jsx("span", {
                                      className:
                                        "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-400",
                                      children: "Active",
                                    }),
                                  }),
                                  e.jsx("td", {
                                    className: "py-3 px-3 text-right",
                                    children: e.jsx("button", {
                                      onClick: () => D(t),
                                      className:
                                        "px-3 py-1.5 text-xs font-bold bg-[#111214] hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-[#111214] rounded-lg shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1 active:scale-95",
                                      children: "Inspect",
                                    }),
                                  }),
                                ],
                              },
                              t.id || s,
                            );
                          }),
                        }),
                      ],
                    }),
                  }),
                  e.jsxs("div", {
                    className:
                      "flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100 dark:border-zinc-800",
                    children: [
                      e.jsxs("span", {
                        children: [
                          "Showing ",
                          Math.min(10, w.length),
                          " of ",
                          G.length,
                          " employees",
                        ],
                      }),
                      e.jsxs("button", {
                        onClick: () => m("employees"),
                        className:
                          "text-slate-700 dark:text-zinc-300 font-semibold hover:underline",
                        children: ["View Full Roster (", G.length, ") →"],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        o === "employees" &&
          e.jsxs("div", {
            className:
              "bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 shadow-2xs space-y-5",
            children: [
              e.jsxs("div", {
                className:
                  "flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                children: [
                  e.jsxs("div", {
                    children: [
                      e.jsx("h2", {
                        className:
                          "text-lg font-bold text-slate-900 dark:text-white",
                        children: "Workforce Employee Directory",
                      }),
                      e.jsx("p", {
                        className: "text-xs text-slate-500 dark:text-zinc-400",
                        children:
                          "Manage all active staff, provision single employee accounts, or bulk import via Excel file",
                      }),
                    ],
                  }),
                  e.jsxs("div", {
                    className: "flex flex-wrap items-center gap-2.5",
                    children: [
                      e.jsxs("button", {
                        onClick: W,
                        className:
                          "px-4 py-2 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-slate-800 dark:text-zinc-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer",
                        children: [
                          e.jsx(J, { className: "w-3.5 h-3.5" }),
                          e.jsx("span", {
                            children: "Download Template (.CSV)",
                          }),
                        ],
                      }),
                      e.jsxs("button", {
                        onClick: () => u((t) => ({ ...t, addEmployee: !0 })),
                        className:
                          "px-4 py-2 bg-[#111214] hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer",
                        children: [
                          e.jsx(Y, { className: "w-3.5 h-3.5 text-[#A3E635]" }),
                          e.jsx("span", {
                            children: "Add Employee / Bulk Excel",
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              e.jsxs("div", {
                className: "grid grid-cols-1 sm:grid-cols-12 gap-3",
                children: [
                  e.jsxs("div", {
                    className: "sm:col-span-8 relative",
                    children: [
                      e.jsx(ze, {
                        className:
                          "w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2",
                      }),
                      e.jsx("input", {
                        type: "text",
                        placeholder:
                          "Search employee name, work email, code, department...",
                        value: h,
                        onChange: (t) => V(t.target.value),
                        className:
                          "w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none",
                      }),
                    ],
                  }),
                  e.jsx("div", {
                    className: "sm:col-span-4",
                    children: e.jsxs("select", {
                      value: g,
                      onChange: (t) => j(t.target.value),
                      className:
                        "w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer",
                      children: [
                        e.jsx("option", {
                          value: "all",
                          children: "All Roles",
                        }),
                        e.jsx("option", {
                          value: "super_admin",
                          children: "Super Admin",
                        }),
                        e.jsx("option", {
                          value: "hr_manager",
                          children: "HR Manager",
                        }),
                        e.jsx("option", {
                          value: "department_manager",
                          children: "Dept Manager",
                        }),
                        e.jsx("option", {
                          value: "employee",
                          children: "Employee",
                        }),
                      ],
                    }),
                  }),
                ],
              }),
              e.jsx("div", {
                className:
                  "border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden",
                children: e.jsx("div", {
                  className: "overflow-x-auto",
                  children: e.jsxs("table", {
                    className: "w-full text-left text-xs",
                    children: [
                      e.jsx("thead", {
                        className:
                          "bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 text-slate-400 text-[10px] font-bold uppercase tracking-wider",
                        children: e.jsxs("tr", {
                          children: [
                            e.jsx("th", {
                              className: "p-3.5",
                              children: "Employee",
                            }),
                            e.jsx("th", {
                              className: "p-3.5",
                              children: "Code",
                            }),
                            e.jsx("th", {
                              className: "p-3.5",
                              children: "Department",
                            }),
                            e.jsx("th", {
                              className: "p-3.5",
                              children: "Designation",
                            }),
                            e.jsx("th", {
                              className: "p-3.5",
                              children: "Role",
                            }),
                            e.jsx("th", {
                              className: "p-3.5",
                              children: "Status",
                            }),
                            e.jsx("th", {
                              className: "p-3.5 text-right",
                              children: "Actions",
                            }),
                          ],
                        }),
                      }),
                      e.jsx("tbody", {
                        className:
                          "divide-y divide-slate-100 dark:divide-zinc-800",
                        children: w.map((t, s) =>
                          e.jsxs(
                            "tr",
                            {
                              className:
                                "hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors",
                              children: [
                                e.jsx("td", {
                                  className: "p-3.5",
                                  children: e.jsxs("div", {
                                    className: "flex items-center gap-3",
                                    children: [
                                      e.jsx("img", {
                                        src:
                                          t.avatar ||
                                          "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
                                        alt: t.name,
                                        className:
                                          "w-8 h-8 rounded-full object-cover shrink-0",
                                      }),
                                      e.jsxs("div", {
                                        children: [
                                          e.jsx("p", {
                                            className:
                                              "font-bold text-slate-900 dark:text-white text-xs",
                                            children: t.name,
                                          }),
                                          e.jsx("p", {
                                            className:
                                              "text-[11px] text-slate-400",
                                            children: t.email,
                                          }),
                                        ],
                                      }),
                                    ],
                                  }),
                                }),
                                e.jsx("td", {
                                  className:
                                    "p-3.5 font-mono font-bold text-slate-700 dark:text-zinc-300",
                                  children: t.employee_code || `EMP-${1e3 + s}`,
                                }),
                                e.jsx("td", {
                                  className: "p-3.5 font-medium",
                                  children: t.department,
                                }),
                                e.jsx("td", {
                                  className: "p-3.5 text-slate-500",
                                  children: t.designation,
                                }),
                                e.jsx("td", {
                                  className: "p-3.5",
                                  children: e.jsx("span", {
                                    className:
                                      "text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800",
                                    children:
                                      t.role_display ||
                                      t.role_name ||
                                      "Employee",
                                  }),
                                }),
                                e.jsx("td", {
                                  className: "p-3.5",
                                  children: e.jsx("span", {
                                    className:
                                      "text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200",
                                    children: "Active",
                                  }),
                                }),
                                e.jsx("td", {
                                  className: "p-3.5 text-right",
                                  children: e.jsx("button", {
                                    onClick: () => D(t),
                                    className:
                                      "px-3 py-1.5 text-xs font-bold bg-[#111214] hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-[#111214] rounded-lg shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1 active:scale-95",
                                    children: "View Dossier",
                                  }),
                                }),
                              ],
                            },
                            s,
                          ),
                        ),
                      }),
                    ],
                  }),
                }),
              }),
            ],
          }),
        o === "hierarchy" &&
          e.jsx("div", {
            className:
              "bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 shadow-2xs",
            children: e.jsx(Ge, {}),
          }),
        o === "departments" &&
          e.jsxs("div", {
            className: "space-y-4",
            children: [
              e.jsxs("div", {
                className: "flex items-center justify-between",
                children: [
                  e.jsxs("div", {
                    children: [
                      e.jsx("h2", {
                        className:
                          "text-lg font-bold text-slate-900 dark:text-white",
                        children: "Corporate Departments",
                      }),
                      e.jsx("p", {
                        className: "text-xs text-slate-500 dark:text-zinc-400",
                        children:
                          "Departmental headcount allocation and manpower split",
                      }),
                    ],
                  }),
                  e.jsxs("button", {
                    onClick: () => u((t) => ({ ...t, createDepartment: !0 })),
                    className:
                      "h-9 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs",
                    children: [
                      e.jsx(de, { className: "w-3.5 h-3.5" }),
                      e.jsx("span", { children: "+ Create Department" }),
                    ],
                  }),
                ],
              }),
              e.jsx("div", {
                className:
                  "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4",
                children: te.map((t, s) => {
                  const r = t.membersCount || 0,
                    i = Math.min(100, Math.round((r / Me) * 100));
                  return e.jsxs(
                    "div",
                    {
                      className:
                        "p-5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 shadow-2xs flex flex-col justify-between space-y-4",
                      children: [
                        e.jsxs("div", {
                          children: [
                            e.jsxs("div", {
                              className:
                                "flex items-center justify-between mb-2",
                              children: [
                                e.jsx("span", {
                                  className:
                                    "font-mono text-[11px] font-bold bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 px-2 py-0.5 rounded border border-slate-200/60 dark:border-zinc-700",
                                  children: t.code,
                                }),
                                e.jsx("span", {
                                  className:
                                    "text-[11px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full",
                                  children: "Active",
                                }),
                              ],
                            }),
                            e.jsx("h3", {
                              className:
                                "text-base font-bold text-slate-900 dark:text-white",
                              children: t.name,
                            }),
                            e.jsxs("p", {
                              className:
                                "text-xs text-slate-500 dark:text-zinc-400 mt-1",
                              children: [
                                "HOD: ",
                                e.jsx("span", {
                                  className:
                                    "font-semibold text-slate-800 dark:text-zinc-200",
                                  children: t.hod || "Appointed Director",
                                }),
                              ],
                            }),
                          ],
                        }),
                        e.jsxs("div", {
                          className:
                            "pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-2",
                          children: [
                            e.jsxs("div", {
                              className:
                                "flex items-center justify-between text-xs",
                              children: [
                                e.jsx("span", {
                                  className: "text-slate-500 font-medium",
                                  children: "Headcount",
                                }),
                                e.jsxs("span", {
                                  className:
                                    "font-bold text-slate-900 dark:text-white tabular-nums",
                                  children: [r, " Staff"],
                                }),
                              ],
                            }),
                            e.jsx("div", {
                              className:
                                "w-full h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden",
                              children: e.jsx("div", {
                                className:
                                  "h-full bg-slate-900 dark:bg-white rounded-full transition-all",
                                style: { width: `${i}%` },
                              }),
                            }),
                          ],
                        }),
                      ],
                    },
                    s,
                  );
                }),
              }),
            ],
          }),
        b &&
          e.jsx(Ce, {
            isOpen: !0,
            onClose: () => f(null),
            metrics: y,
            initialTab: b,
            onViewEmployeeDetail: D,
            onNavigateTab: l,
          }),
      ],
    })
  );
};
export { jt as SuperAdminDashboard, jt as default };
