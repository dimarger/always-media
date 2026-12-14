import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import Work from './pages/Work';
import Showcase from './pages/Showcase';
import Admin from './pages/Admin';
import { PageTransitionProvider } from './motion/PageTransition';
import { ScrollProgressBar } from './motion/ScrollChoreography';

/** HashRouter + Lusion-style page transition curtain & right-edge scroll rail. */
export default function App() {
  return (
    <HashRouter>
      <PageTransitionProvider>
        <ScrollProgressBar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/work" element={<Work />} />
          <Route path="/showreel" element={<Showcase />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PageTransitionProvider>
    </HashRouter>
  );
}
