import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Analyzer from "./pages/Analyzer";
import HistoryPage from "./pages/HistoryPage";
import Analytics from "./pages/Analytics";
import Testing from "./pages/Testing";
import DesignThinking from "./pages/DesignThinking";
import About from "./pages/About";
import AuthPage from "./pages/AuthPage";
import CommunityReports from "./pages/CommunityReports";
import Profile from "./pages/Profile";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="analyze" element={<Analyzer />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="testing" element={<Testing />} />
          <Route path="design-thinking" element={<DesignThinking />} />
          <Route path="about" element={<About />} />
          <Route path="login" element={<AuthPage mode="login" />} />
          <Route path="signup" element={<AuthPage mode="signup" />} />
          <Route path="reset-password" element={<AuthPage mode="reset" />} />
          <Route path="update-password" element={<AuthPage mode="update" />} />
          <Route path="reports" element={<CommunityReports />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
