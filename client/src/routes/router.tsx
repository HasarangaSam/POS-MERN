import { createBrowserRouter } from 'react-router';
import { HomePage } from './HomePage';

// Feature routes (login, pos, products, …) are added here as they are built.
export const router = createBrowserRouter([{ path: '/', element: <HomePage /> }]);
