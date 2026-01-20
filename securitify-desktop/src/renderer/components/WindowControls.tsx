import React from 'react';
import { MinusIcon, SquareIcon, XMarkIcon } from '@heroicons/react/24/outline';

export default function WindowControls(): React.ReactElement {
  const handleMinimize = (): void => {
    window.electronAPI.windowMinimize();
  };

  const handleMaximize = (): void => {
    window.electronAPI.windowMaximize();
  };

  const handleClose = (): void => {
    window.electronAPI.windowClose();
  };

  return (
    <div className="window-controls">
      <button
        className="window-button minimize"
        onClick={handleMinimize}
        aria-label="Minimize"
      >
        <MinusIcon className="w-4 h-4" />
      </button>
      <button
        className="window-button maximize"
        onClick={handleMaximize}
        aria-label="Maximize"
      >
        <SquareIcon className="w-4 h-4" />
      </button>
      <button
        className="window-button close"
        onClick={handleClose}
        aria-label="Close"
      >
        <XMarkIcon className="w-4 h-4" />
      </button>
    </div>
  );
}
