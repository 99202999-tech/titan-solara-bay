// TITAN. Optional C++17 verifier for the streamed character geometry.
// The game never loads this program. contact.mjs supplies little-endian data
// through stdin. All source and test coordinates are in millimetres.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

namespace {
using std::max;
using std::min;
using std::string;
using std::vector;

struct Vec {
    float x, y, z;
    Vec operator+(Vec q) const { return {x + q.x, y + q.y, z + q.z}; }
    Vec operator-(Vec q) const { return {x - q.x, y - q.y, z - q.z}; }
    Vec operator*(float a) const { return {x * a, y * a, z * a}; }
    float component(int axis) const { return axis == 0 ? x : axis == 1 ? y : z; }
};

float dot(Vec a, Vec b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

Vec cross(Vec a, Vec b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

float squared(Vec a) { return dot(a, a); }

struct Pose {
    Vec x, y, z, t;
    Vec map(Vec p) const { return t + x * p.x + y * p.y + z * p.z; }
};

struct Box {
    Vec lo = {1.e7f, 1.e7f, 1.e7f};
    Vec hi = {-1.e7f, -1.e7f, -1.e7f};

    void put(Vec p) {
        lo = {min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)};
        hi = {max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)};
    }

    void include(const Box &other) {
        put(other.lo);
        put(other.hi);
    }

    float distanceSquared(const Box &other) const {
        Vec a = lo - other.hi, b = other.lo - hi;
        return squared({max(0.f, max(a.x, b.x)),
                        max(0.f, max(a.y, b.y)),
                        max(0.f, max(a.z, b.z))});
    }
};

struct Triangle {
    Vec v[3];
    Vec centre() const { return (v[0] + v[1] + v[2]) * (1.f / 3.f); }

    Box bounds() const {
        Box box;
        for (auto point : v) box.put(point);
        return box;
    }

    Triangle map(const Pose &pose) const {
        return {{pose.map(v[0]), pose.map(v[1]), pose.map(v[2])}};
    }
};

// The minimum distance between two triangles is attained at a face and a
// vertex, at an edge pair, or at an intersection. Keep squared distances
// throughout the search and take a square root only for the final report.
float segmentDistance(Vec p, Vec a, Vec b) {
    Vec d = b - a;
    float t = std::clamp(dot(d, p - a) / (squared(d) + 1.e-25f), 0.f, 1.f);
    return squared(p - a - d * t);
}

float pointDistance(Vec p, const Triangle &triangle) {
    Vec a = triangle.v[0], b = triangle.v[1], c = triangle.v[2];
    Vec n = cross(b - a, c - a);
    if (squared(n) > 1.e-20f &&
        dot(cross(b - a, p - a), n) >= 0 &&
        dot(cross(c - b, p - b), n) >= 0 &&
        dot(cross(a - c, p - c), n) >= 0) {
        float height = dot(p - a, n);
        return height * height / squared(n);
    }
    return min(segmentDistance(p, a, b), min(segmentDistance(p, b, c), segmentDistance(p, c, a)));
}

bool crosses(const Triangle &triangle, Vec a, Vec b) {
    Vec p = triangle.v[0], u = triangle.v[1] - p, v = triangle.v[2] - p;
    Vec d = b - a, w = cross(d, v), z = a - p;
    float det = dot(u, w);
    if (std::abs(det) < 1.e-12f) return false;
    float x = dot(z, w) / det;
    if (x < 0 || x > 1) return false;
    Vec q = cross(z, u);
    float y = dot(d, q) / det;
    if (y < 0 || x + y > 1) return false;
    float t = dot(v, q) / det;
    return t >= 0 && t <= 1;
}

float triangleDistance(const Triangle &a, const Triangle &b) {
    float best = 1.e15f;
    for (int i = 0; i < 3; ++i) {
        Vec p = a.v[i], q = a.v[(i + 1) % 3];
        if (crosses(b, p, q) || crosses(a, b.v[i], b.v[(i + 1) % 3])) return 0;
        best = min(best, min(pointDistance(p, b), pointDistance(b.v[i], a)));
        Vec u = q - p;
        for (int j = 0; j < 3; ++j) {
            Vec r = b.v[j], s = b.v[(j + 1) % 3];
            Vec v = s - r, w = p - r, n = cross(u, v);
            float n2 = squared(n);
            if (n2 < 1.e-17f) continue;
            float x = dot(cross(v, w), n) / n2;
            if (x < 0 || x > 1) continue;
            float y = dot(cross(u, w), n) / n2;
            if (y < 0 || y > 1) continue;
            best = min(best, squared(w + u * x - v * y));
        }
    }
    return best;
}

// A static garment BVH lets all poses share one acceleration structure.
// Moving the head into the body's frame also removes floating-origin error.
struct Node {
    Box box;
    int left = -1, right = -1, begin = 0, end = 0;
};

struct Tree {
    vector<Triangle> triangles;
    vector<Node> nodes;

    int build(int begin, int end) {
        int index = static_cast<int>(nodes.size());
        nodes.emplace_back();
        Box box;
        for (int i = begin; i < end; ++i) box.include(triangles[i].bounds());
        nodes[index].box = box;
        if (end - begin < 8) {
            nodes[index].begin = begin;
            nodes[index].end = end;
            return index;
        }
        Vec span = box.hi - box.lo;
        int axis = span.x > span.y && span.x > span.z ? 0 : span.y > span.z ? 1 : 2;
        int middle = (begin + end) / 2;
        auto at = triangles.begin();
        std::nth_element(at + begin, at + middle, at + end,
            [axis](const Triangle &u, const Triangle &v) {
                return u.centre().component(axis) < v.centre().component(axis);
            });
        int left = build(begin, middle);
        int right = build(middle, end);
        nodes[index].left = left;
        nodes[index].right = right;
        return index;
    }

    float nearest(int index, const Triangle &triangle, const Box &box, float best) const {
        const Node &node = nodes[index];
        if (node.box.distanceSquared(box) >= best) return best;
        if (node.left < 0) {
            for (int i = node.begin; i < node.end; ++i) {
                if (triangles[i].bounds().distanceSquared(box) >= best) continue;
                best = min(best, triangleDistance(triangles[i], triangle));
            }
            return best;
        }
        int a = node.left, b = node.right;
        if (nodes[a].box.distanceSquared(box) > nodes[b].box.distanceSquared(box)) std::swap(a, b);
        best = nearest(a, triangle, box, best);
        return best == 0 ? 0 : nearest(b, triangle, box, best);
    }
};

struct Motion { Pose toBody, toNeck; };

struct FaceVertex {
    float values[40];
    Vec vec(int i) const { return {values[i], values[i + 1], values[i + 2]}; }
    Vec point(Vec shape) const {
        return vec(0) + vec(19) * shape.x + vec(22) * shape.y + vec(25) * shape.z;
    }
    int material() const { return static_cast<int>(values[11]); }
    bool moves() const {
        return squared(vec(19)) + squared(vec(22)) + squared(vec(25)) > 1.e-10f;
    }
};

struct Index { uint32_t v[3]; };

template<class T> vector<T> readArray(uint32_t count) {
    vector<T> rows(count);
    if (!std::cin.read(reinterpret_cast<char *>(rows.data()), sizeof(T) * count))
        throw std::runtime_error("Truncated rehearsal input");
    return rows;
}

// The radial half-line meets the garment at one point. Interpolate the
// triangles of the two relevant rings at the rim vertex's exact height.
// Each ring repeats its first vertex once for the fabric UV seam.
float overlap(const vector<Vec> &neck, Vec p) {
    float s = std::clamp((p.y + 193.f) / 5.f, 0.f, 43.f);
    int level = min(static_cast<int>(s), 42);
    float k = s - level;
    auto levelPoint = [&](int i) {
        int id = 49 * level + i;
        return neck[id] * (1 - k) + neck[id + 49] * k;
    };
    float factor = 1.e7f;
    for (int i = 0; i < 48; ++i) {
        auto intersect = [&](Vec a, Vec b) {
            Vec d = b - a;
            float denominator = d.x * p.z - p.x * d.z;
            if (std::abs(denominator) < 1.e-10f) return;
            float t = (p.x * a.z - p.z * a.x) / denominator;
            float f = (d.x * a.z - a.x * d.z) / denominator;
            if (t >= -1.e-5f && t <= 1.00001f && f > 0) factor = min(factor, f);
        };
        int j = level * 49 + i;
        Vec diagonal = neck[j] * (1 - k) + neck[j + 50] * k;
        intersect(levelPoint(i), diagonal);
        intersect(diagonal, levelPoint(i + 1));
    }
    if (factor >= 1.e7f) throw std::runtime_error("Unresolved neck section");
    return (factor - 1.f) * std::hypot(p.x, p.z);
}

struct Result {
    float minimum = 1.e7f;
    int index = -1, count = 0, total = 0;
    Vec witness = {};

    void sample(float distance, int pose, Vec point) {
        if (distance < minimum) {
            minimum = distance;
            index = pose;
            witness = point;
        }
        ++total;
        if (distance <= 0) ++count;
    }

    void print(const string &name) const {
        if (index < 0) return;
        std::cout << std::fixed << std::setprecision(4) << name << ' ' << minimum << ' '
                  << index << ' ' << count << ' ' << total << " (" << witness.x << ','
                  << witness.y << ',' << witness.z << ")\n";
    }
};

Result inspect(const Tree &garment, const vector<Triangle> &region, const vector<Motion> &poses) {
    Result result;
    if (region.empty()) return result;
    for (unsigned i = 0; i < poses.size(); ++i) {
        float limit = max(1.e-7f, min(1.e6f, result.minimum * result.minimum));
        float best = limit;
        Vec closest = {};
        for (const Triangle &triangle : region) {
            Triangle test = triangle.map(poses[i].toBody);
            float hit = garment.nearest(0, test, test.bounds(), best);
            if (hit < best) {
                best = hit;
                closest = triangle.centre();
                if (hit == 0) break;
            }
        }
        result.sample(best < limit ? std::sqrt(best) : 1.e7f, i, closest);
    }
    return result;
}

void check() {
    static_assert(sizeof(Vec) == 12 && sizeof(Index) == 12 &&
                  sizeof(Triangle) == 36 && sizeof(Motion) == 96);
    auto size = readArray<uint32_t>(5);
    if (!size[0] || size[0] > 500000 || size[1] > 1000000 || !size[2] ||
        size[2] > 5000 || !size[3] || size[3] > 500000 || size[4] > size[0])
        throw std::runtime_error("Invalid rehearsal size");
    auto vertices = readArray<FaceVertex>(size[0]);
    auto indices = readArray<Index>(size[1]);
    auto poses = readArray<Motion>(size[2]);
    Tree garment;
    garment.triangles = readArray<Triangle>(size[3]);
    auto neck = readArray<Vec>(44 * 49);
    auto rim = readArray<uint32_t>(size[4]);
    garment.build(0, static_cast<int>(garment.triangles.size()));

    const Vec shapes[] = {{0, 0, 0}, {.83f, .17f, .21f}, {1, 0, 0}, {1, .5f, .5f}};
    vector<Triangle> jaw[4], hair, frames, movingHair[4], movingFrames[4];
    for (Index tri : indices) {
        auto &a = vertices.at(tri.v[0]);
        auto &b = vertices.at(tri.v[1]);
        auto &c = vertices.at(tri.v[2]);
        int material = a.material();
        Triangle base = {{a.vec(0), b.vec(0), c.vec(0)}};
        if (base.bounds().lo.y > 86.f) continue;
        // Beard fibres may follow the jaw while the rest of the hairstyle
        // is fixed to the skull. Test fixed triangles once and moving
        // triangles at the same four expressions as the underlying skin.
        bool fibre = material == 2 || material == 8;
        if ((fibre || material == 5) && !a.moves() && !b.moves() && !c.moves()) {
            (fibre ? hair : frames).push_back(base);
            continue;
        }
        bool chin = material == 0 && base.centre().z <= -32.f && base.bounds().lo.y <= 36.f;
        if (!chin && !fibre && material != 5) continue;
        for (int k = 0; k < 4; ++k) {
            Vec shape = shapes[k];
            Triangle moved = {{a.point(shape), b.point(shape), c.point(shape)}};
            if (chin) jaw[k].push_back(moved);
            else if (fibre) movingHair[k].push_back(moved);
            else movingFrames[k].push_back(moved);
        }
    }
    for (int k = 0; k < 4; ++k) {
        Result seal;
        for (unsigned i = 0; i < poses.size(); ++i) {
            for (uint32_t id : rim) {
                Vec point = vertices.at(id).point(shapes[k]);
                seal.sample(overlap(neck, poses[i].toNeck.map(point)), i, point);
            }
        }
        seal.print("overlap-" + std::to_string(k));
        inspect(garment, jaw[k], poses).print("jaw-" + std::to_string(k));
        inspect(garment, movingHair[k], poses).print("moving-hair-" + std::to_string(k));
        inspect(garment, movingFrames[k], poses).print("moving-metal-" + std::to_string(k));
    }
    inspect(garment, hair, poses).print("hair");
    inspect(garment, frames, poses).print("eyewear-or-jewellery");
}
} // namespace

int main() {
#ifdef _WIN32
    _setmode(_fileno(stdin), _O_BINARY);
#endif
    try {
        check();
    } catch (const std::exception &error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
    return 0;
}
