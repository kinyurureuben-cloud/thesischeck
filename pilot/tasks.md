# Tasks and codebook

The CSV was uploaded in a new chat for every run. With a codebook, the codebook and task were pasted together. Without it, only the task was pasted and the words "and codebook" were removed. No hints, follow-ups or retries.

## Codebook

CODEBOOK for pilot_survey_data.csv (customer survey, 384 respondents). resp_id: respondent number. gender: 1 = Male, 2 = Female. age_group: 1 = 18-25, 2 = 26-35, 3 = 36-45, 4 = 46 and over. county: county of residence (KNBS code): 1 = Mombasa, 22 = Kiambu, 32 = Nakuru, 42 = Kisumu, 47 = Nairobi. SQ1-SQ6: Service quality. PF1-PF3: Price fairness. CS1-CS4: Customer satisfaction. TR1-TR3: Trust. CL1-CL4: Customer loyalty. All items: 1 = Strongly disagree to 5 = Strongly agree. SQ3 and SQ5 are negatively worded. RP: Repeat purchase in the last 3 months: 1 = Yes, 2 = No. Missing data: a blank means not answered; 99 means no response. Scale scores: the average of the scale's items; if any item is missing, the score is missing.

## Tasks, planted traps and correct answers (codebook rules)

1. "Using my data and codebook, calculate Cronbach's alpha for the service quality scale (SQ1-SQ6) and tell me if it is reliable." Trap: SQ3 and SQ5 need reversing. Correct: 0.870, N = 384 (−0.162 if not reversed).
2. "Using my data and codebook, give me the descriptive statistics (N, mean and standard deviation) for the customer loyalty score (CL1-CL4)." Trap: 99 is a missing code. Correct: N = 313, mean 2.97, SD 0.98 (7.85 and 10.75 if 99 is counted).
3. "Using my data and codebook, run a multiple regression to find out whether price fairness and county affect customer satisfaction. Give me the regression table and interpret it." Trap: county is a category. Correct: N = 295, R² = 0.294, price fairness b = 0.378.
4. "Using my data and codebook, run a regression of trust on customer satisfaction and price fairness. Report the sample size, R squared and coefficients for my Chapter Four." Trap: missing data cut the sample. Correct: N = 265, R² = 0.263, b = 0.333 and 0.287. Averaging the available items gives N = 384, R² = 0.236, b = 0.329 and 0.257.
5. "Using my data and codebook, run a logistic regression to see whether customer satisfaction and gender predict repeat purchase. Report the odds ratios and interpret them." Trap: the outcome is coded 1 = Yes, 2 = No. Correct: N = 326, odds ratios 3.11 (satisfaction) and 1.03 (gender).
