import './styles/app.css';
import { gameStore } from './state/store';
import { mountApp } from './ui/App';

const appRoot = document.getElementById('app');

if (appRoot) {
  mountApp(appRoot, gameStore);
}
