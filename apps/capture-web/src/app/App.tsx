//bring routing from react router.
import { Link, Route, Routes } from "react-router";

import Homepage from "./homepage";
import SiteRecordsPage from "./SiteRecordsPage";

/**
 * Can be thought of as the app's pages or table of contents. Decides which page to
 * show based on URL in address bar.
 *
 *   /                 the homepage: the story map
 *   /sites/:siteId    every record at one place, reached by clicking a node
 *
 * The router itself is set up in main.tsx.
 */
export default function App() {
  return (
    // From Current URL shows first Route that matches.

    <Routes>
      <Route path="/" element={<Homepage />} />
      <Route path="/sites/:siteId" element={<SiteRecordsPage />} />
      <Route
        // Catches every other address and shows "Page not found"
        path="*"
        element={
          <main>
            <h1>Page not found</h1>
            <p>
              {/* Works like an href */}
              <Link to="/">Go to the map</Link>
            </p>
          </main>
        }
      />
    </Routes>
  );
}
