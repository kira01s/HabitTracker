export function calculateWater(weight) {
  return Math.round(weight * 35);
}

export function calculateCalories(weight, height, age, gender, activity) {
  let bmr;

  if (gender === "female") {
    bmr = 10 * weight + 6.25 * height - 5 * age - 161;
  } else {
    bmr = 10 * weight + 6.25 * height - 5 * age + 5;
  }

  const multipliers = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
  };

  const maintenance = bmr * multipliers[activity];

  return {
    maintenance: Math.round(maintenance),
    loss: Math.round(maintenance - 400),
    gain: Math.round(maintenance + 400),
  };
}
