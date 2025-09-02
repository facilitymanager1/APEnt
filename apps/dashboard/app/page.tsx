import Dashboard from '@/components/Dashboard'
import AuthenticationDemo from '@/components/AuthenticationDemo'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <AuthenticationDemo />
        </div>
        <Dashboard />
      </div>
    </div>
  )
}
