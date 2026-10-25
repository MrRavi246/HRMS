import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Calendar } from 'lucide-react';
import { useAttendanceQuery } from '../../hooks/useHRMSQueries';
import { getISTDateString } from '../../utils/istDate';

interface AttendanceRecord {
  date?: string | Date;
  status?: string;
  regularizationStatus?: string;
  [key: string]: any;
}

interface TrendPoint {
  rawDate: string;
  date: string;
  present: number;
  absent: number;
  late: number;
}

const CustomTooltip: React.FC<any> = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const presentVal = payload.find((p: any) => p.dataKey === 'present')?.value ?? 0;
    const absentVal = payload.find((p: any) => p.dataKey === 'absent')?.value ?? 0;
    const lateVal = payload.find((p: any) => p.dataKey === 'late')?.value ?? 0;

    return (
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl p-3 shadow-lg text-xs space-y-1.5 min-w-[140px]">
        <p className="font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-zinc-800 pb-1">
          {label}
        </p>
        <div className="flex items-center justify-between gap-3 text-emerald-600 dark:text-emerald-400 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Present
          </span>
          <span className="font-bold tabular-nums">{presentVal}</span>
        </div>
        <div className="flex items-center justify-between gap-3 text-rose-600 dark:text-rose-400 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            Absent
          </span>
          <span className="font-bold tabular-nums">{absentVal}</span>
        </div>
        <div className="flex items-center justify-between gap-3 text-amber-600 dark:text-amber-400 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Late
          </span>
          <span className="font-bold tabular-nums">{lateVal}</span>
        </div>
      </div>
    );
  }
  return null;
};

export const AttendanceTrendChart: React.FC = () => {
  const [dateRange, setDateRange] = useState<'7d' | '30d'>('30d');

  // Compute ISO dates for API query
  const { startDateStr, endDateStr, datesList } = useMemo(() => {
    const daysCount = dateRange === '7d' ? 7 : 30;
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (daysCount - 1));

    const sStr = getISTDateString(start);
    const eStr = getISTDateString(end);

    const list: { iso: string; formatted: string }[] = [];
    const iter = new Date(start);
    while (iter <= end) {
      const iso = getISTDateString(iter);
      const day = iter.getDate().toString().padStart(2, '0');
      const month = iter.toLocaleString('en-US', { timeZone: 'Asia/Kolkata', month: 'short' });
      list.push({ iso, formatted: `${day} ${month}` });
      iter.setDate(iter.getDate() + 1);
    }

    return {
      startDateStr: sStr,
      endDateStr: eStr,
      datesList: list,
    };
  }, [dateRange]);

  // Fetch real attendance records using existing query
  const { data: attendanceData = [], isLoading } = useAttendanceQuery({
    startDate: startDateStr,
    endDate: endDateStr,
  });

  // Aggregate real API records by date
  const chartData: TrendPoint[] = useMemo(() => {
    if (!attendanceData || attendanceData.length === 0) {
      return [];
    }

    const countsMap = new Map<string, { present: number; absent: number; late: number }>();

    for (const record of attendanceData as AttendanceRecord[]) {
      if (!record.date) continue;
      let dateKey = '';
      if (typeof record.date === 'string') {
        dateKey = record.date.split('T')[0];
      } else if (record.date instanceof Date) {
        dateKey = getISTDateString(record.date);
      }
      if (!dateKey) continue;

      if (!countsMap.has(dateKey)) {
        countsMap.set(dateKey, { present: 0, absent: 0, late: 0 });
      }
      const entry = countsMap.get(dateKey)!;
      const status = (record.status || '').toLowerCase();

      if (status === 'present' || status === 'half_day') {
        entry.present += 1;
      } else if (status === 'late') {
        entry.late += 1;
      } else if (status === 'absent') {
        entry.absent += 1;
      }
    }

    // Map each day in the sequence
    return datesList.map(({ iso, formatted }) => {
      const counts = countsMap.get(iso) || { present: 0, absent: 0, late: 0 };
      return {
        rawDate: iso,
        date: formatted,
        present: counts.present,
        absent: counts.absent,
        late: counts.late,
      };
    });
  }, [attendanceData, datesList]);

  const hasData = chartData.length > 0 && chartData.some(d => d.present > 0 || d.absent > 0 || d.late > 0);

  return (
    <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs">
      {/* Card Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Attendance Trend
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {dateRange === '7d' ? 'Last 7 days' : 'Last 30 days'} workforce attendance trajectory
          </p>
        </div>

        {/* 7 Days / 30 Days Toggle */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setDateRange('7d')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              dateRange === '7d'
                ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            7 Days
          </button>
          <button
            type="button"
            onClick={() => setDateRange('30d')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              dateRange === '30d'
                ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            30 Days
          </button>
        </div>
      </div>

      {/* Chart Body */}
      {isLoading ? (
        <div className="h-[280px] flex flex-col justify-between p-4 animate-pulse">
          <div className="h-4 bg-slate-100 dark:bg-zinc-800 rounded w-1/4" />
          <div className="h-44 bg-slate-100 dark:bg-zinc-800/60 rounded-xl w-full" />
          <div className="flex justify-between gap-2 pt-2">
            <div className="h-3 bg-slate-100 dark:bg-zinc-800 rounded w-12" />
            <div className="h-3 bg-slate-100 dark:bg-zinc-800 rounded w-12" />
            <div className="h-3 bg-slate-100 dark:bg-zinc-800 rounded w-12" />
            <div className="h-3 bg-slate-100 dark:bg-zinc-800 rounded w-12" />
            <div className="h-3 bg-slate-100 dark:bg-zinc-800 rounded w-12" />
          </div>
        </div>
      ) : !hasData ? (
        <div className="h-[280px] flex flex-col items-center justify-center text-slate-500 dark:text-zinc-400 space-y-2">
          <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-400 dark:text-zinc-500">
            <Calendar className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
            Attendance data unavailable
          </p>
          <p className="text-xs text-slate-400 dark:text-zinc-500">
            No attendance logs found for the selected {dateRange === '7d' ? '7 days' : '30 days'} window.
          </p>
        </div>
      ) : (
        <>
          <div className="w-full h-[280px]">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" className="dark:stroke-zinc-800" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  dy={8}
                  interval={dateRange === '30d' ? 4 : 0}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  allowDecimals={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="present"
                  name="Present"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, fill: '#10B981', strokeWidth: 0 }}
                />
                <Line
                  type="monotone"
                  dataKey="absent"
                  name="Absent"
                  stroke="#F43F5E"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, fill: '#F43F5E', strokeWidth: 0 }}
                />
                <Line
                  type="monotone"
                  dataKey="late"
                  name="Late"
                  stroke="#F59E0B"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, fill: '#F59E0B', strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Legend matching SuperAdmin dashboard style */}
          <div className="flex items-center justify-center gap-6 pt-3 mt-2 border-t border-slate-100 dark:border-zinc-800 text-center">
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-300 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Present</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-300 font-semibold">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span>Absent</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-300 font-semibold">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span>Late</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
