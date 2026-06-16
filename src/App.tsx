import { useTmaCalculator } from './app/useTmaCalculator';
import { EventList } from './components/EventList';
import { TacticalMap } from './components/TacticalMap';
import { TargetMatrix } from './components/TargetMatrix';
import { ToastHost } from './components/ToastHost';
import { TopConsole } from './components/TopConsole';
import './styles.css';

export function App() {
  const calculator = useTmaCalculator();

  return (
    <main className="console-shell">
      <section className="top-console">
        <TopConsole model={calculator.controls} />
        <TargetMatrix model={calculator.targets} />
      </section>

      <section className="lower-console">
        <EventList model={calculator.events} />
        <TacticalMap model={calculator.map} />
      </section>

      <ToastHost />
    </main>
  );
}
