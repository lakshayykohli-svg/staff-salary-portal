import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";

export const metadata = {
  title: "Privacy Policy | SRDC Staff Portal",
  description:
    "SRDC internal staff payroll slip portal privacy policy and Google Drive API usage notice.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#eef2f6]">
      <header className="border-b-2 border-[#E10600] bg-[#0d0f12] px-4 py-3 text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/srdc-logo.png"
              alt="SRDC Logo"
              className="h-10 w-auto rounded-lg object-contain"
            />
            <div>
              <p className="text-sm font-extrabold tracking-wide">
                SRDC STAFF PORTAL
              </p>
              <p className="text-[11px] text-slate-400">
                Sita Ram Diwan Chand &bull; Since 1955
              </p>
            </div>
          </div>

          <Link
            href="/login"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#E10600] px-3.5 text-xs font-bold text-white hover:bg-[#c20500]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Portal</span>
          </Link>
        </div>
      </header>

      <div className="px-4 py-8 sm:py-10">
        <div className="mx-auto max-w-2xl">
          <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6 border-b border-slate-100 pb-5">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Privacy Policy
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                SRDC Internal Staff Salary &amp; Advance Slip Portal
              </p>
            </div>

            <div className="space-y-6 text-sm leading-relaxed text-slate-700 sm:text-base">
              <section>
                <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-slate-900">
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                  1. Internal Operational Purpose
                </h2>
                <p>
                  This portal is a private, internal business application for{" "}
                  <strong>Sita Ram Diwan Chand (SRDC)</strong> used solely by
                  authorized management and outlet staff across Pitampura, Paschim
                  Vihar, Gurugram, and Faridabad locations to upload, organize, and
                  review staff salary slips and advance payment slips.
                </p>
              </section>

              <section>
                <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-slate-900">
                  <Lock className="h-5 w-5 text-[#E10600]" />
                  2. Google Drive Usage (<code>drive.file</code> Scope)
                </h2>
                <p>
                  Uploaded slip images and PDF documents are stored privately inside
                  the business owner&apos;s Google Drive account under an
                  application-created root folder (<code>Staff_Salary_Portal</code>)
                  organized by outlet and employee.
                </p>
                <p className="mt-2">
                  The application uses the restricted{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
                    https://www.googleapis.com/auth/drive.file
                  </code>{" "}
                  OAuth2 scope, which grants access exclusively to folders and files
                  created by this portal itself. It cannot view, modify, or delete any
                  unrelated files or personal folders in the Google Drive account.
                </p>
              </section>

              <section>
                <h2 className="mb-2 text-base font-bold text-slate-900">
                  3. Data Stored &amp; Access Controls
                </h2>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Database Records:</strong> Employee names, internal
                    employee IDs, outlet assignments, slip dates, optional notes, and
                    Google Drive file IDs are stored in an encrypted PostgreSQL
                    database for fast search and access control.
                  </li>
                  <li>
                    <strong>Role Isolation:</strong> Outlet managers can only view and
                    upload slips for their explicitly assigned outlet(s). Master Admin
                    can edit/remove records and revoke any user&apos;s access
                    immediately.
                  </li>
                  <li>
                    <strong>No Third-Party Sharing:</strong> Staff payroll records and
                    files are never sold, shared with external parties, or used for
                    advertising or model training.
                  </li>
                </ul>
              </section>

              <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 sm:text-sm">
                For account access, corrections, or removal of internal staff records,
                please contact the Portal Master Administrator.
              </section>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
