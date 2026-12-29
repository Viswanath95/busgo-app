import { Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import BookingSuccess from "./pages/BookingSuccess";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import SearchResults from "./pages/SearchResults";
import SeatSelection from "./pages/SeatSelection";

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/search" element={<SearchResults />} />
          <Route 
            path="/schedules/:scheduleId/seats" 
            element={
            <ProtectedRoute>
              <SeatSelection />
            </ProtectedRoute>
            } 
          />
          <Route 
            path="/booking/success"
            element={
              <ProtectedRoute>
                <BookingSuccess />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<p className="p-10 text-center text-slate-600">Page not found</p>} />
        </Routes>
      </main>
    </>
  );
}