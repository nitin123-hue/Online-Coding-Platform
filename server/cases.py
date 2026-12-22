from random import SystemRandom

random = SystemRandom()


def line(items):
    return " ".join(map(str, items))


def extra_case(pid):
    if pid == "1":
        values = random.sample(range(1000, 5000), 30)
        i, j = sorted(random.sample(range(len(values)), 2))
        values[i], values[j] = random.sample(range(1, 100), 2)
        return str(values[i] + values[j]) + "\n" + line(values), line([i, j])
    if pid == "2":
        values = random.sample(range(-50, 50), 7)
        return line(values), line(values[i] for i in (3, 1, 4, 0, 5, 2, 6))
    if pid == "3":
        values = [random.randint(-50, 50) for _ in range(32)]
        return line(values), str(
            max(sum(values[i:j]) for i in range(32) for j in range(i + 1, 33))
        )
    if pid == "4":
        a, b, c, d = random.sample(range(1, 100), 4)
        return f"4 4\n0 1 {a}\n1 3 {b}\n0 2 {c}\n2 3 {d}", str(min(a + b, c + d))
    if pid == "5":
        s = ""
        for _ in range(12):
            left, right = random.choice(["()", "[]", "{}"])
            s = left + s + right
        return (s, "YES") if random.randrange(2) else (s[1:], "NO")
    values = [random.randint(-100, 100) for _ in range(55)]
    return line(values), line(sorted(values))
