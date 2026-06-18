/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import HomeView from './components/HomeView';
import ArtStudio from './components/ArtStudio';

export default function App() {
  const [currentView, setCurrentView] = useState<'home' | 'studio'>('home');

  return (
    <div className="w-full min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden antialiased">
      <AnimatePresence mode="wait">
        {currentView === 'home' ? (
          <motion.div
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
            className="w-full min-h-screen"
          >
            <HomeView onEnterStudio={() => setCurrentView('studio')} />
          </motion.div>
        ) : (
          <motion.div
            key="studio"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
            className="w-full h-screen"
          >
            <ArtStudio onBackToHome={() => setCurrentView('home')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
