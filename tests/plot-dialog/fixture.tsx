import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PlotSetupDialog } from '../../src/components/PlotSetupDialog';

function Fixture() {
  const [open, setOpen] = useState(true);
  return <>
    <button onClick={() => setOpen(true)}>Open form</button>
    <PlotSetupDialog open={open} onOpenChange={setOpen} onSubmit={async plot => {
      const response = await fetch('/test-save', { method: 'POST', body: JSON.stringify(plot) });
      return response.ok;
    }} />
  </>;
}

createRoot(document.getElementById('root')!).render(<Fixture />);
