import { DismissibleOverlay } from './DismissibleOverlay';

export class SignInPopup extends DismissibleOverlay {
  protected readonly close = this.page.getByRole('button', { name: /dismiss sign[- ]in info/i });
}
