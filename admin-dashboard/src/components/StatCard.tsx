interface StatCardProps {
  title: string;
  value: number | string;
  icon: string;
  color?: string; // tailwind bg-* class
}

export default function StatCard({
  title,
  value,
  icon,
  color = "bg-indigo-50",
}: StatCardProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
        </div>
        <div
          className={`${color} h-12 w-12 rounded-lg flex items-center justify-center text-2xl`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
