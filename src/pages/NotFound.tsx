import { Link } from 'react-router-dom';
import { Empty } from '@/components/ui/primitives';
export default function NotFound() { return <Empty title="Page not found">That address doesn't exist in this prototype. <Link className="text-accent underline" to="/overview">Go to the overview</Link>.</Empty>; }
