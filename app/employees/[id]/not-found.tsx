import Link from "next/link";
import { ArrowLeft, UserX } from "lucide-react";

export default function EmployeeNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
          <UserX className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">Employee Not Found</h1>
        <p className="mt-1 text-sm text-slate-600">
          This employee record does not exist or may have been removed.
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Employees</span>
        </Link>
      </div>
    </div>
  );
}
