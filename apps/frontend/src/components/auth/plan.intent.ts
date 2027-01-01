// The marketing site sends people to /auth?plan=PRO. Registration can detour
// through an activation email, so the choice is kept in localStorage and only
// consumed once authentication actually succeeds.
const KEY = 'postitza_plan';

export const rememberPlan = (plan: string | null | undefined) => {
  if (!plan) return;
  try {
    window.localStorage.setItem(KEY, plan);
  } catch (e) {
    /** storage disabled **/
  }
};

export const destinationAfterAuth = () => {
  try {
    const plan = window.localStorage.getItem(KEY);
    if (plan) {
      window.localStorage.removeItem(KEY);
      return `/billing?plan=${encodeURIComponent(plan)}`;
    }
  } catch (e) {
    /** storage disabled **/
  }

  return '/dashboard';
};
