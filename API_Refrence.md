# API Endpoints Reference

Complete inventory of backend API endpoints under `/api/v1/`, separated into **Student**

- **Student**: 181 endpoints
- **Total**: 181 endpoints

## 1. APIs (`/api/v1/student`)

| Endpoint                                                                | Usecase                                               | Part    |
| ----------------------------------------------------------------------- | ----------------------------------------------------- | ------- |
| `POST /api/v1/student/auth/send-otp`                                    | Send Unified OTP (Student Auth)                       | student |
| `POST /api/v1/student/auth/login/send-otp`                              | Send Login OTP (Student Auth)                         | student |
| `POST /api/v1/student/auth/login/verify-otp`                            | Verify Login OTP (Student Auth)                       | student |
| `POST /api/v1/student/auth/register/send-otp`                           | Send Registration OTP (Student Auth)                  | student |
| `POST /api/v1/student/auth/register/validate-otp`                       | Validate Registration OTP (Student Auth)              | student |
| `POST /api/v1/student/auth/register/verify-otp`                         | Verify Registration OTP (Student Auth)                | student |
| `GET /api/v1/student/auth/me`                                           | Fetch Student Auth resource at `/me`                  | student |
| `POST /api/v1/student/auth/logout`                                      | Logout (Student Auth)                                 | student |
| `POST /api/v1/student/auth/exchange-handoff`                            | Exchange Handoff Token (Student Auth)                 | student |
| `GET /api/v1/student/profile`                                           | Get Profile (Profile)                                 | student |
| `GET /api/v1/student/profile/stats`                                     | Get Profile Stats (Profile)                           | student |
| `GET /api/v1/student/profile/subscription-status`                       | Get Subscription Status (Profile)                     | student |
| `GET /api/v1/student/profile/subscriptions`                             | Get Subscriptions (Profile)                           | student |
| `POST /api/v1/student/profile/image`                                    | Upload Profile Image (Profile)                        | student |
| `PUT /api/v1/student/profile`                                           | Update Profile (Profile)                              | student |
| `PUT /api/v1/student/profile/change-password`                           | Change Password (Profile)                             | student |
| `POST /api/v1/student/profile/change-password`                          | Change Password (Profile)                             | student |
| `DELETE /api/v1/student/profile/image`                                  | Delete Profile Image (Profile)                        | student |
| `GET /api/v1/student/dashboard/init`                                    | Get Dashboard Init (Dashboard)                        | student |
| `GET /api/v1/student/dashboard/stats`                                   | Get Dashboard Stats (Dashboard)                       | student |
| `GET /api/v1/student/dashboard/quick-access`                            | Get Quick Access (Dashboard)                          | student |
| `GET /api/v1/student/dashboard/summary`                                 | Get Dashboard Summary (Dashboard)                     | student |
| `GET /api/v1/student/courses`                                           | Get Available Courses (Courses)                       | student |
| `GET /api/v1/student/courses/selected`                                  | Get Student Course (Courses)                          | student |
| `GET /api/v1/student/courses/:courseId`                                 | Get Course By Id (Courses)                            | student |
| `GET /api/v1/student/courses/:courseId/hierarchy`                       | Get Course Hierarchy (Courses)                        | student |
| `GET /api/v1/student/courses/:courseId/subjects`                        | Get Subjects By Course (Courses)                      | student |
| `GET /api/v1/student/subjects/:subjectId/topics`                        | Get Topics By Subject (Courses)                       | student |
| `GET /api/v1/student/subscription/status`                               | Get Subscription Status (Subscriptions)               | student |
| `GET /api/v1/student/subscription/plans`                                | Get Upgrade Plans (Subscriptions)                     | student |
| `GET /api/v1/student/dashboard/subscription-status`                     | Get Subscription Status (Subscriptions)               | student |
| `GET /api/v1/student/status`                                            | Get Subscription Status (Subscriptions)               | student |
| `GET /api/v1/student`                                                   | Get Subscription Status (Subscriptions)               | student |
| `GET /api/v1/student/payments/history`                                  | Get History (Payments)                                | student |
| `POST /api/v1/student/payments/create-order`                            | Create Order (Payments)                               | student |
| `POST /api/v1/student/payments/verify`                                  | Verify Payment (Payments)                             | student |
| `POST /api/v1/student/payments/validate-coupon`                         | Validate Coupon (Payments)                            | student |
| `POST /api/v1/student/payments/cancel`                                  | Cancel Payment (Payments)                             | student |
| `POST /api/v1/student/payments/reconcile`                               | Reconcile Order (Payments)                            | student |
| `GET /api/v1/student/exams`                                             | List Current Exams (Exams)                            | student |
| `POST /api/v1/student/exams/attempts/estimate`                          | Estimate Attempt (Exams)                              | student |
| `GET /api/v1/student/exams/attempts/:examId/:paperId`                   | Get Attempt (Exams)                                   | student |
| `GET /api/v1/student/exams/:examId/meta`                                | Get Metadata (Exams)                                  | student |
| `GET /api/v1/student/exams/:examId/live-stats`                          | Get Live Stats (Exams)                                | student |
| `GET /api/v1/student/exams/:examId/:paperId/questions`                  | Get Questions (Exams)                                 | student |
| `GET /api/v1/student/exams/:examId/:paperId/solutions`                  | Get Solutions (Exams)                                 | student |
| `POST /api/v1/student/exams/attempts/sync`                              | Sync Attempt (Exams)                                  | student |
| `POST /api/v1/student/exams/attempts/submit`                            | Submit Attempt (Exams)                                | student |
| `GET /api/v1/student/subjects`                                          | Get Student Subjects (Subjects)                       | student |
| `GET /api/v1/student/subjects/topics`                                   | Get Student Topics By Subject (Subjects)              | student |
| `POST /api/v1/student/subjects`                                         | Create Subject (Custom Subjects)                      | student |
| `POST /api/v1/student`                                                  | Create Subject (Custom Subjects)                      | student |
| `GET /api/v1/student/pyq/topics`                                        | Get Pyq Topics (PYQ Practice)                         | student |
| `GET /api/v1/student/pyq/questions/most-repeated`                       | Get Most Repeated Questions (PYQ Practice)            | student |
| `GET /api/v1/student/pyq/questions/important`                           | Get Important Questions (PYQ Practice)                | student |
| `GET /api/v1/student/pyq/questions/last-5-years`                        | Get Last5 Years Questions (PYQ Practice)              | student |
| `GET /api/v1/student/pyq/questions/incorrect`                           | Get Previously Incorrect Questions (PYQ Practice)     | student |
| `GET /api/v1/student/pyq/questions/:topicId`                            | Get Pyq Questions By Topic (PYQ Practice)             | student |
| `GET /api/v1/student/pyq/progress`                                      | Get Student Pyq Progress (PYQ Practice)               | student |
| `GET /api/v1/student/pyq/bookmarks`                                     | Get Bookmarked Questions (PYQ Practice)               | student |
| `GET /api/v1/student/pyq/bookmark/status/:question_id`                  | Check Bookmark Status (PYQ Practice)                  | student |
| `GET /api/v1/student/pyq/unified/questions`                             | Get Unified Questions (PYQ Practice)                  | student |
| `GET /api/v1/student/pyq/unified/topics`                                | Get Unified Topics (PYQ Practice)                     | student |
| `GET /api/v1/student/pyq/unified/subjects`                              | Get Unified Subjects (PYQ Practice)                   | student |
| `GET /api/v1/student/pyq/unified/suggestions`                           | Get Unified Suggestions (PYQ Practice)                | student |
| `GET /api/v1/student/pyq/unified/filters`                               | Get Unified Filters (PYQ Practice)                    | student |
| `POST /api/v1/student/pyq/submit`                                       | Submit Pyq Answer (PYQ Practice)                      | student |
| `POST /api/v1/student/pyq/bookmark/toggle`                              | Toggle Bookmark (PYQ Practice)                        | student |
| `POST /api/v1/student/pyq/open-suggestion`                              | Get Suggestion Destination (PYQ Practice)             | student |
| `POST /api/v1/student/pyq/translate-batch`                              | Translate Pyq Batch (PYQ Practice)                    | student |
| `GET /api/v1/student/new/subjects`                                      | Get Subjects (Legacy Practice Helpers)                | student |
| `GET /api/v1/student/new/topics`                                        | Get Topics (Legacy Practice Helpers)                  | student |
| `GET /api/v1/student/new/keywords`                                      | Get Keywords (Legacy Practice Helpers)                | student |
| `GET /api/v1/student/new/questions`                                     | Get Questions (Legacy Practice Helpers)               | student |
| `GET /api/v1/student/new/questions-mains`                               | Get Questions Mains (Legacy Practice Helpers)         | student |
| `GET /api/v1/student/new/quick-practice-set`                            | Get Quick Practice Set (Legacy Practice Helpers)      | student |
| `GET /api/v1/student/new/my-progress`                                   | My Progress (Legacy Practice Helpers)                 | student |
| `GET /api/v1/student/new/error-notes-questions`                         | Error Notes Questions (Legacy Practice Helpers)       | student |
| `GET /api/v1/student/new/accuracy-of-subjects`                          | Accuracy Of Subjects (Legacy Practice Helpers)        | student |
| `GET /api/v1/student/new/available-tests`                               | Available Tests (Legacy Practice Helpers)             | student |
| `GET /api/v1/student/new/get-test-result/:id`                           | Get Test Results (Legacy Practice Helpers)            | student |
| `PUT /api/v1/student/new/update-error-notes`                            | Update Error Notes (Legacy Practice Helpers)          | student |
| `GET /api/v1/student/tests/stats`                                       | Get Test Stats (Tests)                                | student |
| `GET /api/v1/student/tests/ongoing`                                     | Get Ongoing Tests (Tests)                             | student |
| `GET /api/v1/student/tests`                                             | Get Available Tests (Tests)                           | student |
| `GET /api/v1/student/tests/:testId`                                     | Get Test By Id (Tests)                                | student |
| `GET /api/v1/student/tests/:testId/instructions`                        | Get Test Instructions (Tests)                         | student |
| `GET /api/v1/student/tests/:testId/questions`                           | Get Test Questions (Tests)                            | student |
| `GET /api/v1/student/tests/:testId/results`                             | Get Test Results (Tests)                              | student |
| `GET /api/v1/student/tests/:testId/results/:attemptId`                  | Get Detailed Results (Tests)                          | student |
| `GET /api/v1/student/tests/:testId/leaderboard`                         | Get Leaderboard (Tests)                               | student |
| `GET /api/v1/student/tests/:testId/attempts`                            | Get Attempt History (Tests)                           | student |
| `GET /api/v1/student/tests/:testId/answers/:attemptId`                  | Get Answers For Review (Tests)                        | student |
| `GET /api/v1/student/tests/:testId/can-reattempt`                       | Check Reattempt Eligibility (Tests)                   | student |
| `POST /api/v1/student/tests/create`                                     | Create Test (Tests)                                   | student |
| `POST /api/v1/student/tests/:testId/abandon`                            | Abandon Test (Tests)                                  | student |
| `POST /api/v1/student/tests/:testId/start`                              | Start Test (Tests)                                    | student |
| `POST /api/v1/student/tests/:testId/submit`                             | Submit Test (Tests)                                   | student |
| `GET /api/v1/student/custom-tests`                                      | List User Custom Tests (Custom Tests)                 | student |
| `GET /api/v1/student/custom-tests/:id`                                  | Get Custom Test (Custom Tests)                        | student |
| `POST /api/v1/student/custom-tests`                                     | Create Custom Test (Custom Tests)                     | student |
| `GET /api/v1/student/test-series`                                       | Get Available Test Series (Test Series)               | student |
| `GET /api/v1/student/test-series/enrolled`                              | Get Enrolled Test Series (Test Series)                | student |
| `GET /api/v1/student/test-series/:testSeriesId`                         | Get Test Series By Id (Test Series)                   | student |
| `GET /api/v1/student/test-series/:testSeriesId/tests`                   | Get Test Series Tests (Test Series)                   | student |
| `GET /api/v1/student/test-series/:testSeriesId/progress`                | Get Test Series Progress (Test Series)                | student |
| `POST /api/v1/student/test-series/:testSeriesId/enroll`                 | Enroll In Test Series (Test Series)                   | student |
| `GET /api/v1/student/test-series-plan/eligibility`                      | Check Eligibility (Test Series Plan)                  | student |
| `POST /api/v1/student/test-series-plan/register-free`                   | Register Free (Test Series Plan)                      | student |
| `GET /api/v1/student/mega-test/eligibility`                             | Check Eligibility (Mega Tests)                        | student |
| `POST /api/v1/student/mega-test/register-free`                          | Register Free (Mega Tests)                            | student |
| `GET /api/v1/student/analytics/performance`                             | Get Performance Analytics (Analytics)                 | student |
| `GET /api/v1/student/analytics/subject-wise`                            | Get Subject Wise Analytics (Analytics)                | student |
| `GET /api/v1/student/analytics/weekly-activity`                         | Get Weekly Activity (Analytics)                       | student |
| `GET /api/v1/student/analytics/progress`                                | Get Progress Analytics (Analytics)                    | student |
| `GET /api/v1/student/analytics/topic-wise`                              | Get Topic Wise Analytics (Analytics)                  | student |
| `GET /api/v1/student/analytics/past-trends`                             | Get Past Trends (Analytics)                           | student |
| `GET /api/v1/student/analytics/leaderboard`                             | Get Leaderboard (Analytics)                           | student |
| `GET /api/v1/student/planner`                                           | Get Planner Data (Study Planner)                      | student |
| `GET /api/v1/student/planner/stats`                                     | Get Planner Stats (Study Planner)                     | student |
| `GET /api/v1/student/planner/active`                                    | Get Active Planner (Study Planner)                    | student |
| `GET /api/v1/student/planner/:plannerId/progress`                       | Get Study Progress (Study Planner)                    | student |
| `GET /api/v1/student/planner/:plannerId/schedules`                      | Filter Planner Schedules (Study Planner)              | student |
| `GET /api/v1/student/planner/:id`                                       | Get Planner By Id (Study Planner)                     | student |
| `POST /api/v1/student/planner/schedule`                                 | Create Schedule Item (Study Planner)                  | student |
| `POST /api/v1/student/planner/generate-ai-plan`                         | Generate AIPlan (Study Planner)                       | student |
| `POST /api/v1/student/planner/generate`                                 | Generate Ai Planner (Study Planner)                   | student |
| `POST /api/v1/student/planner/:plannerId/regenerate`                    | Regenerate Planner (Study Planner)                    | student |
| `PUT /api/v1/student/planner/active/reorder`                            | Reorder Schedules (Study Planner)                     | student |
| `PUT /api/v1/student/planner/schedule/:scheduleId`                      | Update Schedule Item (Study Planner)                  | student |
| `PUT /api/v1/student/planner/schedule/:scheduleId/complete`             | Mark Schedule Completed (Study Planner)               | student |
| `PUT /api/v1/student/planner/item/:scheduleId/complete`                 | Mark Planner Item Completed (Study Planner)           | student |
| `PUT /api/v1/student/planner/item/:scheduleId/edit`                     | Edit Planner Item (Study Planner)                     | student |
| `DELETE /api/v1/student/planner/schedule/:scheduleId`                   | Delete Schedule Item (Study Planner)                  | student |
| `GET /api/v1/student/goals`                                             | Get Goals (Goals)                                     | student |
| `GET /api/v1/student/goals/daily`                                       | Get Daily Goals (Goals)                               | student |
| `GET /api/v1/student/goals/stats`                                       | Get Goal Stats (Goals)                                | student |
| `GET /api/v1/student/goals/day-wise`                                    | Get Day Wise Goals (Goals)                            | student |
| `POST /api/v1/student/goals/day-wise`                                   | Save Day Wise Goals (Goals)                           | student |
| `POST /api/v1/student/goals`                                            | Create Goal (Goals)                                   | student |
| `PUT /api/v1/student/goals/:goalId`                                     | Update Goal (Goals)                                   | student |
| `PUT /api/v1/student/goals/:goalId/progress`                            | Update Goal Progress (Goals)                          | student |
| `DELETE /api/v1/student/goals/:goalId`                                  | Delete Goal (Goals)                                   | student |
| `GET /api/v1/student/notes`                                             | Get Notes (Notes)                                     | student |
| `GET /api/v1/student/notes/stats`                                       | Get Notes Stats (Notes)                               | student |
| `GET /api/v1/student/notes/search`                                      | Search Notes (Notes)                                  | student |
| `GET /api/v1/student/notes/:noteId`                                     | Get Note By Id (Notes)                                | student |
| `POST /api/v1/student/notes`                                            | Create Note (Notes)                                   | student |
| `PUT /api/v1/student/notes/:noteId`                                     | Update Note (Notes)                                   | student |
| `PUT /api/v1/student/notes/:noteId/favorite`                            | Toggle Favorite (Notes)                               | student |
| `DELETE /api/v1/student/notes/:noteId`                                  | Delete Note (Notes)                                   | student |
| `GET /api/v1/student/study-material/subjects`                           | Get Subjects With Questions (Study Material)          | student |
| `GET /api/v1/student/study-material/subjects/:subject_id/questions`     | Get Questions By Subject (Study Material)             | student |
| `GET /api/v1/student/study-material/subjects/:subject_id/top-questions` | Get Top Questions By Subject (Study Material)         | student |
| `GET /api/v1/student/study-material/subjects/:subject_id/topics`        | Get Topics By Subject (Study Material)                | student |
| `GET /api/v1/student/announcements`                                     | Get Announcements (Content)                           | student |
| `GET /api/v1/student/reading-history`                                   | Get Reading History (Content)                         | student |
| `GET /api/v1/student/news`                                              | Get News Feed (Daily News)                            | student |
| `GET /api/v1/student/news/bookmarks`                                    | Get Bookmarks (Daily News)                            | student |
| `GET /api/v1/student/news/categories`                                   | Get Blog Categories (Daily News)                      | student |
| `GET /api/v1/student/news/trending`                                     | Get Trending Content (Daily News)                     | student |
| `GET /api/v1/student/news/by-date`                                      | Get Content By Date (Daily News)                      | student |
| `GET /api/v1/student/news/:blogId`                                      | Get Blog By Id (Daily News)                           | student |
| `POST /api/v1/student/news/:id/bookmark`                                | Toggle Bookmark (Daily News)                          | student |
| `GET /api/v1/student/current-affairs`                                   | Get Current Affairs (Current Affairs)                 | student |
| `POST /api/v1/student/current-affairs/:id/read`                         | Record Read (Current Affairs)                         | student |
| `GET /api/v1/student/current-affairs/:id/file`                          | Download Pdf File (Current Affairs)                   | student |
| `GET /api/v1/student/shorts/exams`                                      | Get Exam Types (Shorts)                               | student |
| `GET /api/v1/student/shorts`                                            | Get Shorts (Shorts)                                   | student |
| `GET /api/v1/student/shorts/:id/comments`                               | Get Comments (Shorts)                                 | student |
| `GET /api/v1/student/shorts/:id`                                        | Get Short By Id (Shorts)                              | student |
| `POST /api/v1/student/shorts/:id/like`                                  | Like Short (Shorts)                                   | student |
| `POST /api/v1/student/shorts/:id/unlike`                                | Unlike Short (Shorts)                                 | student |
| `POST /api/v1/student/shorts/:id/dislike`                               | Dislike Short (Shorts)                                | student |
| `POST /api/v1/student/shorts/:id/undislike`                             | Undislike Short (Shorts)                              | student |
| `POST /api/v1/student/shorts/:id/bookmark`                              | Bookmark Short (Shorts)                               | student |
| `POST /api/v1/student/shorts/:id/comments`                              | Add Comment (Shorts)                                  | student |
| `GET /api/v1/student/testimonials/featured`                             | Get Featured Testimonials (Testimonials)              | student |
| `GET /api/v1/student/testimonials/public`                               | Get Public Testimonials (Testimonials)                | student |
| `POST /api/v1/student/testimonials/submit`                              | Submit Feedback (Testimonials)                        | student |
| `GET /api/v1/student/ai-chat/suggestions`                               | Get Student Ai Chat Suggestions (AI Chat Suggestions) | student |
