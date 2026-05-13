import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatHour(hour: number) {
  return `${hour.toString().padStart(2, '0')}:00`;
}

export function exportToCSV(events: any[], planName: string) {
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const headers = ['Title', 'Day', 'Start Time', 'Duration (hrs)', 'Status'];
  
  const rows = events.map(event => [
    event.title,
    days[event.dayIndex],
    formatHour(event.startHour),
    event.duration,
    event.completed ? 'Completed' : 'Pending'
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${planName.replace(/\s+/g, '_')}_plan.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
