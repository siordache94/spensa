import { Button, Stack } from '../ui/index.ts'
import { Link } from 'react-router'
export default function NotFound() {
  return (
    <Stack className="sp-narrow">
      <h1 className="sp-title">Page not found</h1>
      <p className="sp-dim">That link doesn't lead anywhere in Spensa.</p>
      <Button component={Link} to="/" w="fit-content">Back to Plan</Button>
    </Stack>
  )
}