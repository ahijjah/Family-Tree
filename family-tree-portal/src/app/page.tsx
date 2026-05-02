import Link from 'next/link'

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="px-6 py-4 border-b bg-white">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <span className="text-lg font-bold text-indigo-700">Family Tree Portal</span>
          <div className="flex gap-3">
            <Link href="/auth/login" className="text-sm font-medium text-gray-600 hover:text-gray-900 px-3 py-2">Sign in</Link>
            <Link href="/auth/signup" className="text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg px-4 py-2">Get started</Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
        <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 leading-tight mb-4">
          Build your family tree<br />
          <span className="text-indigo-600">together</span>
        </h1>
        <p className="text-lg text-gray-600 max-w-xl mb-8">
          A collaborative platform for families to preserve their lineage. Simple, controlled, and designed for everyone.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <Link href="/auth/signup" className="inline-flex items-center justify-center px-6 py-3 text-base font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors">
            Create your tree
          </Link>
          <Link href="/auth/login" className="inline-flex items-center justify-center px-6 py-3 text-base font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-xl transition-colors">
            Sign in
          </Link>
        </div>
      </main>

      <section className="bg-white border-t px-6 py-12">
        <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8 text-center">
          {[
            { title: 'Role-based access', desc: 'Super admins, admins, editors, contributors, and viewers — everyone has a place.' },
            { title: 'Approval workflow', desc: 'Contributors submit changes. Admins review and approve before anything goes live.' },
            { title: 'Lineage modes', desc: 'Choose inclusive or male-line mode to match your cultural traditions.' },
          ].map(f => (
            <div key={f.title} className="flex flex-col gap-2">
              <h3 className="font-semibold text-gray-900">{f.title}</h3>
              <p className="text-sm text-gray-600">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
