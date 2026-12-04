import globalPage from '../global_page/global.page';

class ReviewerPage {
  private readonly startReviewButton = '.review-btn';
  private readonly approveButton = '.approve-btn';
  private readonly rejectButton = '.reject-btn';
  private readonly reasonInput = '.reason-input';

  public startReview(): void {
    globalPage.registeredRow().find(this.startReviewButton).click();
  }

  public approve(): void {
    globalPage.registeredRow().find(this.approveButton).click();
  }

  public reject(reason: string): void {
    globalPage.registeredRow().find(this.reasonInput).clear();
    globalPage.registeredRow().find(this.reasonInput).type(reason);
    globalPage.registeredRow().find(this.rejectButton).click();
  }
}

export default new ReviewerPage();
