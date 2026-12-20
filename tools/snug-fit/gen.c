/* Snug Fit level generator.

   Board: 5 rows x 11 columns = 55 holes. 12 pieces: 1 of 3 balls, 3 of 4, 8 of 5.
   1. Sample random full solutions of the empty board.
   2. From each solution, make levels: free k pieces, keep the rest fixed in place.
   3. For each level, count its solutions (capped at 60) and the search nodes, as a difficulty score.

   Output: one line per candidate level:
     k solutions nodes canonical_key code
   build.py picks and orders the levels from these lines.

   The level code must match decode() in ../../snug-fit/index.html:
     for each piece 0..11: two base64 chars, the anchor cell (r*11+c) then the orientation 0..7,
     then two base64 chars for a 12-bit mask of the free pieces.
   Orientation o: flip x first if o&4, then turn (x,y) -> (-y,x) (o&3) times,
   then move the shape so its smallest x and y are 0, and sort cells by (y,x).
   The anchor is the shape's first cell after the sort.

   Build: gcc -O3 -march=native -o gen gen.c
   Run:   ./gen SEED SOLUTIONS > candidates.txt */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>

#define W 11
#define H 5
#define NC (W*H)
#define NP 12
typedef uint64_t u64;

static const int SHAPES[NP][5][2] = {
  {{0,0},{0,1},{1,1}},                 /* 0  V3 */
  {{0,0},{1,0},{2,0},{3,0}},           /* 1  I4 */
  {{0,0},{0,1},{0,2},{1,2}},           /* 2  L4 */
  {{0,0},{1,0},{0,1},{1,1}},           /* 3  O4 */
  {{0,0},{0,1},{0,2},{0,3},{1,3}},     /* 4  L5 */
  {{0,0},{1,0},{1,1},{2,1},{3,1}},     /* 5  N5 */
  {{0,0},{1,0},{0,1},{1,1},{0,2}},     /* 6  P5 */
  {{0,0},{2,0},{0,1},{1,1},{2,1}},     /* 7  U5 */
  {{0,0},{0,1},{0,2},{1,2},{2,2}},     /* 8  V5 */
  {{0,0},{0,1},{1,1},{1,2},{2,2}},     /* 9  W5 */
  {{1,0},{0,1},{1,1},{2,1},{3,1}},     /* 10 Y5 */
  {{0,0},{1,0},{2,0},{1,1},{1,2}},     /* 11 T5 */
};
static const int SIZE[NP] = {3,4,4,4,5,5,5,5,5,5,5,5};
static const char B64[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/* placements by piece and anchor cell */
typedef struct { u64 m; int o; } Pl;
static Pl PL[NP][NC][8];
static int NPL[NP][NC];

static u64 rng = 88172645463325252ULL;
static u64 rnd(void){ rng ^= rng << 13; rng ^= rng >> 7; rng ^= rng << 17; return rng; }

static void orient(int p, int o, int out[5][2]) {
  int n = SIZE[p];
  for (int i = 0; i < n; i++) {
    int x = SHAPES[p][i][0], y = SHAPES[p][i][1];
    if (o & 4) x = -x;
    for (int k = 0; k < (o & 3); k++) { int t = x; x = -y; y = t; }
    out[i][0] = x; out[i][1] = y;
  }
  int mx = 99, my = 99;
  for (int i = 0; i < n; i++) { if (out[i][0] < mx) mx = out[i][0]; if (out[i][1] < my) my = out[i][1]; }
  for (int i = 0; i < n; i++) { out[i][0] -= mx; out[i][1] -= my; }
  for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++)
    if (out[j][1] < out[i][1] || (out[j][1] == out[i][1] && out[j][0] < out[i][0])) {
      int a = out[i][0], b = out[i][1]; out[i][0] = out[j][0]; out[i][1] = out[j][1]; out[j][0] = a; out[j][1] = b;
    }
}

static void setup(void) {
  for (int p = 0; p < NP; p++) {
    u64 seen[8]; int ns = 0;
    for (int o = 0; o < 8; o++) {
      int c[5][2]; orient(p, o, c);
      u64 key = 0; for (int i = 0; i < SIZE[p]; i++) key |= 1ULL << (c[i][1] * 8 + c[i][0]);
      int dup = 0; for (int s = 0; s < ns; s++) if (seen[s] == key) dup = 1;
      if (dup) continue;
      seen[ns++] = key;
      for (int r = 0; r < H; r++) for (int q = 0; q < W; q++) {
        u64 m = 0; int ok = 1;
        for (int i = 0; i < SIZE[p]; i++) {
          int y = r + c[i][1] - c[0][1], x = q + c[i][0] - c[0][0];
          if (x < 0 || y < 0 || x >= W || y >= H) { ok = 0; break; }
          m |= 1ULL << (y * W + x);
        }
        if (ok) { int a = r * W + q; PL[p][a][NPL[p][a]].m = m; PL[p][a][NPL[p][a]++].o = o; }
      }
    }
  }
}

static u64 NB[NC];
static void setup_nb(void) {
  for (int i = 0; i < NC; i++) {
    int r = i / W, c = i % W; u64 m = 0;
    if (r > 0) m |= 1ULL << (i - W);
    if (r < H - 1) m |= 1ULL << (i + W);
    if (c > 0) m |= 1ULL << (i - 1);
    if (c < W - 1) m |= 1ULL << (i + 1);
    NB[i] = m;
  }
}
static const u64 FULL = (1ULL << NC) - 1;

/* dead if a hole is closed in on all four sides, or a pair of holes is closed in */
static int dead(u64 b) {
  u64 e = ~b & FULL;
  while (e) {
    int i = __builtin_ctzll(e); e &= e - 1;
    u64 n = NB[i] & ~b;
    if (!n) return 1;
    if (!(n & (n - 1))) { int j = __builtin_ctzll(n); if (!(NB[j] & ~b & ~(1ULL << i))) return 1; }
  }
  return 0;
}

/* ---- random full solution ---- */
static int sol_a[NP], sol_o[NP];
static int order[NP];
static int find_one(u64 b, int left) {
  if (b == FULL) return 1;
  int e = __builtin_ctzll(~b);
  for (int k = 0; k < NP; k++) {
    int p = order[k]; if (!(left >> p & 1)) continue;
    int n = NPL[p][e], st = rnd() % (n ? n : 1);
    for (int t = 0; t < n; t++) {
      Pl *pl = &PL[p][e][(st + t) % n];
      if (pl->m & b) continue;
      u64 nb = b | pl->m; if (dead(nb)) continue;
      sol_a[p] = e; sol_o[p] = pl->o;
      if (find_one(nb, left & ~(1 << p))) return 1;
    }
  }
  return 0;
}

/* ---- count solutions of a level ---- */
static long nodes; static int count, cap;
static void count_all(u64 b, int left) {
  nodes++;
  if (b == FULL) { count++; return; }
  int e = __builtin_ctzll(~b);
  for (int p = 0; p < NP && count < cap; p++) {
    if (!(left >> p & 1)) continue;
    for (int t = 0; t < NPL[p][e]; t++) {
      u64 m = PL[p][e][t].m;
      if (m & b) continue;
      u64 nb = b | m; if (dead(nb)) continue;
      count_all(nb, left & ~(1 << p));
      if (count >= cap) return;
    }
  }
}

static u64 place_mask(int p, int a, int o) {
  for (int t = 0; t < NPL[p][a]; t++) if (PL[p][a][t].o == o) return PL[p][a][t].m;
  return 0;
}

/* canonical key of the fixed pieces, the same under the board's 4 symmetries */
static void canon(int fixed, char *out) {
  char g[NC]; memset(g, '.', NC);
  for (int p = 0; p < NP; p++) if (fixed >> p & 1) {
    u64 m = place_mask(p, sol_a[p], sol_o[p]);
    for (int i = 0; i < NC; i++) if (m >> i & 1) g[i] = 'a' + p;
  }
  char best[NC + 1] = {0}, cur[NC + 1] = {0};
  for (int s = 0; s < 4; s++) {
    for (int r = 0; r < H; r++) for (int c = 0; c < W; c++) {
      int R = (s & 1) ? H - 1 - r : r, C = (s & 2) ? W - 1 - c : c;
      cur[r * W + c] = g[R * W + C];
    }
    if (s == 0 || strcmp(cur, best) < 0) memcpy(best, cur, NC + 1);
  }
  memcpy(out, best, NC + 1);
}

int main(int argc, char **argv) {
  rng ^= (u64)(argc > 1 ? atoll(argv[1]) : 1) * 0x9E3779B97F4A7C15ULL; if (!rng) rng = 1;
  int nsol = argc > 2 ? atoi(argv[2]) : 100;
  setup(); setup_nb();
  for (int s = 0; s < nsol; s++) {
    for (int i = 0; i < NP; i++) order[i] = i;
    for (int i = NP - 1; i > 0; i--) { int j = rnd() % (i + 1), t = order[i]; order[i] = order[j]; order[j] = t; }
    if (!find_one(0, (1 << NP) - 1)) continue;
    /* several levels from each solution, one per number of free pieces */
    for (int k = 3; k <= 10; k++) {
      int free = 0, idx[NP]; for (int i = 0; i < NP; i++) idx[i] = i;
      for (int i = NP - 1; i > 0; i--) { int j = rnd() % (i + 1), t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
      for (int i = 0; i < k; i++) free |= 1 << idx[i];
      u64 b = 0;
      for (int p = 0; p < NP; p++) if (!(free >> p & 1)) b |= place_mask(p, sol_a[p], sol_o[p]);
      nodes = 0; count = 0; cap = 60;
      count_all(b, free);
      char key[NC + 1]; canon(~free & ((1 << NP) - 1), key);
      char code[NP * 2 + 3];
      for (int p = 0; p < NP; p++) { code[2 * p] = B64[sol_a[p]]; code[2 * p + 1] = B64[sol_o[p]]; }
      code[24] = B64[free & 63]; code[25] = B64[free >> 6]; code[26] = 0;
      printf("%d %d %ld %s %s\n", k, count, nodes, key, code);
    }
  }
  return 0;
}
