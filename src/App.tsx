/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {Layout} from './components/Layout';
import {AttendanceProvider} from './context/AttendanceContext';
import {ThemeProvider} from './context/ThemeContext';
import {ToastProvider} from './context/ToastContext';
import {AttendAIPage} from './pages/AttendAIPage';
import {CalculatorPage} from './pages/CalculatorPage';
import {DashboardPage} from './pages/DashboardPage';
import {HistoryPage} from './pages/HistoryPage';
import {PredictionsPage} from './pages/PredictionsPage';
import {SubjectsPage} from './pages/SubjectsPage';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AttendanceProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/calculator" element={<CalculatorPage />} />
                <Route path="/subjects" element={<SubjectsPage />} />
                <Route path="/predictions" element={<PredictionsPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/assistant" element={<AttendAIPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AttendanceProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
