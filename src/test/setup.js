import '@testing-library/jest-dom';

// jsdom does not yet implement native modal dialogs.
HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
