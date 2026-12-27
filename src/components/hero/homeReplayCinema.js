import { routeArrow } from "./replayArrow.js";
import { infantryDetail } from "./replayLod.js";
import { departureBank } from "./replayHabitat.js";
import { updateTankTier } from "./replayLod.js";
import { formationLayer, formationFootprints, nearbyLabels, advanceDirection } from "./replayFormations.js";
import { unitBadge } from "./homeReplayFlight.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
// Separate camera and ocean for the low-angle view. World units follow the hero terrain.
// Astronomy Engine topocentric horizon coordinates, 24.48 N 118.31 E.
// 15 minute samples from 1949-10-24 00:00 UTC+8, interpolated in horizon space.
const horizonSamples = [
  [-76.7, 9.56, -70.15, 272.12, 0.048],
  [-75.69, 24.54, -73.4, 273.98, 0.0485],
  [-73.93, 37, -76.64, 276.39, 0.0491],
  [-71.63, 46.83, -79.87, 279.86, 0.0496],
  [-68.97, 54.48, -83.05, 285.84, 0.0502],
  [-66.07, 60.52, -86.07, 300.23, 0.0507],
  [-63.01, 65.37, -88.02, 357.1, 0.0513],
  [-59.83, 69.36, -86.29, 59.4, 0.0518],
  [-56.58, 72.73, -83.3, 75.15, 0.0524],
  [-53.28, 75.63, -80.13, 81.47, 0.053],
  [-49.93, 78.17, -76.92, 85.07, 0.0535],
  [-46.55, 80.45, -73.69, 87.54, 0.0541],
  [-43.16, 82.52, -70.45, 89.45, 0.0547],
  [-39.74, 84.42, -67.21, 91.03, 0.0553],
  [-36.32, 86.2, -63.97, 92.42, 0.0558],
  [-32.89, 87.88, -60.73, 93.68, 0.0564],
  [-29.45, 89.49, -57.5, 94.86, 0.057],
  [-26.01, 91.04, -54.27, 95.98, 0.0576],
  [-22.58, 92.55, -51.05, 97.06, 0.0582],
  [-19.15, 94.03, -47.83, 98.12, 0.0588],
  [-15.72, 95.5, -44.62, 99.17, 0.0594],
  [-12.31, 96.96, -41.41, 100.22, 0.06],
  [-8.9, 98.43, -38.22, 101.27, 0.0606],
  [-5.51, 99.91, -35.03, 102.32, 0.0612],
  [-2.13, 101.42, -31.86, 103.39, 0.0618],
  [0.98, 102.96, -28.7, 104.48, 0.0624],
  [4.08, 104.55, -25.55, 105.59, 0.063],
  [7.29, 106.2, -22.42, 106.73, 0.0636],
  [10.52, 107.91, -19.3, 107.91, 0.0642],
  [13.73, 109.7, -16.21, 109.12, 0.0648],
  [16.91, 111.59, -13.13, 110.37, 0.0655],
  [20.05, 113.58, -10.08, 111.67, 0.0661],
  [23.14, 115.7, -7.05, 113.03, 0.0667],
  [26.18, 117.97, -4.06, 114.44, 0.0673],
  [29.16, 120.4, -1.09, 115.92, 0.068],
  [32.06, 123.02, 1.52, 117.46, 0.0686],
  [34.87, 125.85, 4.23, 119.09, 0.0692],
  [37.57, 128.92, 6.98, 120.81, 0.0699],
  [40.16, 132.27, 9.72, 122.61, 0.0705],
  [42.61, 135.92, 12.42, 124.53, 0.0712],
  [44.89, 139.9, 15.06, 126.55, 0.0718],
  [46.99, 144.24, 17.63, 128.7, 0.0725],
  [48.86, 148.96, 20.12, 130.98, 0.0731],
  [50.49, 154.05, 22.53, 133.4, 0.0738],
  [51.83, 159.5, 24.84, 135.98, 0.0744],
  [52.86, 165.27, 27.05, 138.72, 0.0751],
  [53.55, 171.3, 29.13, 141.63, 0.0758],
  [53.88, 177.48, 31.07, 144.72, 0.0764],
  [53.84, 183.71, 32.87, 148, 0.0771],
  [53.44, 189.87, 34.5, 151.46, 0.0778],
  [52.67, 195.85, 35.95, 155.1, 0.0784],
  [51.57, 201.56, 37.2, 158.91, 0.0791],
  [50.17, 206.94, 38.25, 162.88, 0.0798],
  [48.49, 211.95, 39.07, 166.98, 0.0805],
  [46.56, 216.58, 39.66, 171.2, 0.0811],
  [44.43, 220.84, 40, 175.48, 0.0818],
  [42.1, 224.75, 40.1, 179.8, 0.0825],
  [39.63, 228.33, 39.95, 184.11, 0.0832],
  [37.01, 231.61, 39.55, 188.37, 0.0839],
  [34.28, 234.63, 38.91, 192.56, 0.0846],
  [31.45, 237.42, 38.04, 196.62, 0.0853],
  [28.53, 239.99, 36.95, 200.55, 0.086],
  [25.54, 242.38, 35.65, 204.31, 0.0867],
  [22.49, 244.61, 34.16, 207.89, 0.0874],
  [19.39, 246.7, 32.5, 211.29, 0.0881],
  [16.24, 248.66, 30.67, 214.5, 0.0888],
  [13.05, 250.53, 28.7, 217.53, 0.0895],
  [9.84, 252.3, 26.6, 220.38, 0.0902],
  [6.61, 253.99, 24.38, 223.05, 0.0909],
  [3.4, 255.61, 22.06, 225.56, 0.0916],
  [0.37, 257.19, 19.64, 227.92, 0.0924],
  [-2.85, 258.72, 17.14, 230.13, 0.0931],
  [-6.23, 260.21, 14.56, 232.21, 0.0938],
  [-9.63, 261.68, 11.92, 234.16, 0.0945],
  [-13.04, 263.14, 9.23, 236.01, 0.0953],
  [-16.46, 264.59, 6.5, 237.74, 0.096],
  [-19.88, 266.05, 3.76, 239.38, 0.0967],
  [-23.32, 267.52, 1.09, 240.93, 0.0975],
  [-26.76, 269.02, -1.56, 242.39, 0.0982],
  [-30.19, 270.56, -4.52, 243.78, 0.0989],
  [-33.63, 272.17, -7.5, 245.1, 0.0997],
  [-37.07, 273.85, -10.51, 246.36, 0.1004],
  [-40.49, 275.63, -13.54, 247.55, 0.1012],
  [-43.91, 277.53, -16.6, 248.69, 0.1019],
  [-47.31, 279.61, -19.68, 249.78, 0.1027],
  [-50.69, 281.9, -22.77, 250.81, 0.1034],
  [-54.04, 284.47, -25.88, 251.81, 0.1042],
  [-57.35, 287.4, -29, 252.75, 0.1049],
  [-60.6, 290.83, -32.14, 253.66, 0.1057],
  [-63.77, 294.91, -35.28, 254.52, 0.1065],
  [-66.82, 299.9, -38.44, 255.34, 0.1072],
  [-69.71, 306.16, -41.61, 256.12, 0.108],
  [-72.35, 314.16, -44.78, 256.86, 0.1087],
  [-74.6, 324.51, -47.96, 257.55, 0.1095],
  [-76.27, 337.66, -51.14, 258.2, 0.1103],
  [-77.14, 353.34, -54.33, 258.79, 0.1111],
  [-77.04, 9.94, -57.52, 259.32, 0.1118],
  [-76, 25.22, -60.72, 259.76, 0.1126],
  [-74.2, 37.82, -63.92, 260.11, 0.1134],
  [-71.86, 47.67, -67.11, 260.32, 0.1142],
  [-69.17, 55.29, -70.31, 260.33, 0.115],
  [-66.25, 61.27, -73.51, 260.03, 0.1158],
  [-63.17, 66.06, -76.69, 259.21, 0.1165],
  [-59.98, 70, -79.86, 257.38, 0.1173],
  [-56.72, 73.32, -83, 253.22, 0.1181],
  [-53.4, 76.18, -85.99, 241.43, 0.1189],
  [-50.05, 78.69, -88.08, 189.83, 0.1197],
  [-46.67, 80.93, -86.54, 124.38, 0.1205],
  [-43.26, 82.98, -83.6, 109.2, 0.1213],
  [-39.85, 84.86, -80.49, 104.22, 0.1221],
  [-36.42, 86.62, -77.33, 102.1, 0.1229],
  [-32.99, 88.29, -74.15, 101.14, 0.1237],
  [-29.55, 89.88, -70.96, 100.76, 0.1245],
  [-26.11, 91.42, -67.78, 100.73, 0.1254],
  [-22.68, 92.91, -64.59, 100.91, 0.1262],
  [-19.25, 94.39, -61.41, 101.24, 0.127],
  [-15.83, 95.85, -58.23, 101.68, 0.1278],
  [-12.41, 97.3, -55.05, 102.2, 0.1286],
  [-9.01, 98.76, -51.88, 102.79, 0.1294],
  [-5.62, 100.24, -48.72, 103.44, 0.1303],
  [-2.25, 101.75, -45.56, 104.14, 0.1311],
  [0.87, 103.29, -42.42, 104.88, 0.1319],
  [3.96, 104.88, -39.28, 105.67, 0.1327],
  [7.16, 106.52, -36.15, 106.5, 0.1336],
  [10.39, 108.24, -33.03, 107.38, 0.1344],
  [13.59, 110.03, -29.93, 108.29, 0.1352],
  [16.76, 111.92, -26.84, 109.25, 0.1361],
  [19.89, 113.92, -23.77, 110.26, 0.1369],
  [22.98, 116.04, -20.72, 111.31, 0.1378],
  [26.01, 118.31, -17.69, 112.41, 0.1386],
  [28.97, 120.74, -14.68, 113.56, 0.1394],
  [31.86, 123.36, -11.69, 114.77, 0.1403],
  [34.66, 126.19, -8.74, 116.04, 0.1411],
  [37.36, 129.27, -5.81, 117.38, 0.142],
  [39.93, 132.61, -2.92, 118.78, 0.1428],
  [42.36, 136.26, -0.11, 120.26, 0.1437],
  [44.63, 140.23, 2.36, 121.82, 0.1445],
  [46.71, 144.56, 4.99, 123.47, 0.1454],
  [48.57, 149.25, 7.64, 125.21, 0.1463],
  [50.18, 154.31, 10.25, 127.05, 0.1471],
  [51.51, 159.73, 12.8, 129, 0.148],
  [52.53, 165.46, 15.29, 131.07, 0.1488],
  [53.21, 171.43, 17.71, 133.27, 0.1497],
  [53.54, 177.56, 20.03, 135.6, 0.1506],
  [53.49, 183.73, 22.27, 138.07, 0.1514],
  [53.09, 189.83, 24.39, 140.69, 0.1523],
  [52.33, 195.75, 26.4, 143.47, 0.1532],
  [51.24, 201.41, 28.27, 146.41, 0.1541],
  [49.84, 206.75, 30, 149.51, 0.1549],
  [48.17, 211.73, 31.58, 152.78, 0.1558],
  [46.26, 216.34, 32.98, 156.2, 0.1567],
  [44.13, 220.58, 34.2, 159.78, 0.1576],
  [41.82, 224.47, 35.22, 163.49, 0.1584],
  [39.35, 228.05, 36.03, 167.32, 0.1593],
  [36.75, 231.32, 36.62, 171.25, 0.1602],
  [34.03, 234.34, 36.99, 175.24, 0.1611],
  [31.21, 237.12, 37.13, 179.27, 0.162],
  [28.3, 239.69, 37.04, 183.3, 0.1629],
  [25.32, 242.08, 36.71, 187.3, 0.1638],
  [22.28, 244.31, 36.16, 191.24, 0.1647],
  [19.18, 246.4, 35.39, 195.09, 0.1656],
  [16.04, 248.37, 34.41, 198.82, 0.1665],
  [12.86, 250.23, 33.23, 202.41, 0.1674],
  [9.65, 252, 31.87, 205.86, 0.1683],
  [6.43, 253.69, 30.33, 209.15, 0.1692],
  [3.23, 255.31, 28.63, 212.27, 0.1701],
  [0.22, 256.89, 26.79, 215.23, 0.171],
  [-3.02, 258.41, 24.81, 218.03, 0.1719],
  [-6.4, 259.9, 22.71, 220.66, 0.1728],
  [-9.79, 261.37, 20.5, 223.15, 0.1737],
  [-13.2, 262.82, 18.2, 225.49, 0.1746],
  [-16.62, 264.26, 15.81, 227.69, 0.1755],
  [-20.04, 265.71, 13.34, 229.77, 0.1764],
  [-23.47, 267.18, 10.8, 231.72, 0.1774],
  [-26.91, 268.67, 8.21, 233.56, 0.1783],
  [-30.35, 270.2, 5.58, 235.29, 0.1792],
  [-33.79, 271.79, 2.94, 236.93, 0.1801],
  [-37.22, 273.45, 0.42, 238.48, 0.181],
  [-40.65, 275.21, -2.25, 239.94, 0.182],
  [-44.07, 277.1, -5.13, 241.32, 0.1829],
  [-47.48, 279.15, -8.04, 242.63, 0.1838],
  [-50.86, 281.42, -10.98, 243.87, 0.1847],
  [-54.22, 283.95, -13.94, 245.05, 0.1857],
  [-57.53, 286.85, -16.93, 246.16, 0.1866],
  [-60.79, 290.24, -19.95, 247.22, 0.1875],
  [-63.98, 294.28, -22.98, 248.21, 0.1885],
  [-67.05, 299.23, -26.03, 249.16, 0.1894],
  [-69.96, 305.45, -29.1, 250.05, 0.1903],
  [-72.62, 313.46, -32.18, 250.89, 0.1913],
  [-74.9, 323.88, -35.27, 251.67, 0.1922],
  [-76.61, 337.25, -38.38, 252.4, 0.1931],
  [-77.49, 353.3, -41.49, 253.07, 0.1941],
  [-77.38, 10.33, -44.61, 253.69, 0.195],
  [-76.31, 25.92, -47.74, 254.23, 0.196],
  [-74.47, 38.65, -50.88, 254.69, 0.1969],
  [-72.09, 48.52, -54.02, 255.07, 0.1979],
  [-69.37, 56.1, -57.16, 255.33, 0.1988],
  [-66.42, 62.02, -60.3, 255.45, 0.1998],
  [-63.32, 66.75, -63.44, 255.4, 0.2007],
  [-60.12, 70.64, -66.58, 255.09, 0.2017],
  [-56.85, 73.91, -69.71, 254.43, 0.2026],
  [-53.52, 76.73, -72.82, 253.23, 0.2036],
  [-50.16, 79.2, -75.91, 251.14, 0.2045],
  [-46.78, 81.42, -78.94, 247.45, 0.2055],
  [-43.37, 83.43, -81.86, 240.47, 0.2065],
  [-39.95, 85.29, -84.47, 225.59, 0.2074],
  [-36.52, 87.04, -86.1, 192.07, 0.2084],
  [-33.09, 88.68, -85.51, 148.9, 0.2093],
  [-29.65, 90.26, -83.26, 125.99, 0.2103],
  [-26.22, 91.79, -80.46, 115.86, 0.2113],
  [-22.78, 93.27, -77.48, 110.81, 0.2122],
  [-19.35, 94.74, -74.42, 108.02, 0.2132],
  [-15.93, 96.19, -71.32, 106.43, 0.2142],
  [-12.52, 97.64, -68.2, 105.52, 0.2151],
  [-9.12, 99.1, -65.07, 105.06, 0.2161],
  [-5.74, 100.57, -61.93, 104.88, 0.2171],
  [-2.37, 102.08, -58.79, 104.93, 0.2181],
  [0.77, 103.62, -55.66, 105.13, 0.219],
  [3.83, 105.2, -52.52, 105.45, 0.22],
  [7.04, 106.85, -49.39, 105.87, 0.221],
  [10.25, 108.56, -46.26, 106.38, 0.222],
  [13.45, 110.36, -43.14, 106.96, 0.223],
  [16.61, 112.25, -40.03, 107.61, 0.2239],
  [19.74, 114.24, -36.93, 108.32, 0.2249],
  [22.81, 116.37, -33.84, 109.08, 0.2259],
  [25.83, 118.64, -30.76, 109.9, 0.2269],
  [28.79, 121.07, -27.7, 110.77, 0.2279],
  [31.67, 123.69, -24.65, 111.69, 0.2289],
  [34.45, 126.53, -21.62, 112.67, 0.2298],
  [37.14, 129.6, -18.61, 113.7, 0.2308],
  [39.7, 132.95, -15.62, 114.79, 0.2318],
  [42.12, 136.59, -12.66, 115.94, 0.2328],
  [44.37, 140.55, -9.72, 117.16, 0.2338],
  [46.44, 144.86, -6.82, 118.44, 0.2348],
  [48.28, 149.53, -3.94, 119.79, 0.2358],
  [49.88, 154.57, -1.11, 121.23, 0.2368],
  [51.2, 159.95, 1.39, 122.74, 0.2378],
  [52.2, 165.63, 3.95, 124.34, 0.2388],
  [52.88, 171.56, 6.57, 126.03, 0.2398],
  [53.19, 177.63, 9.15, 127.82, 0.2408],
  [53.15, 183.74, 11.69, 129.73, 0.2418],
  [52.74, 189.78, 14.17, 131.74, 0.2428],
  [51.99, 195.65, 16.57, 133.88, 0.2438],
  [50.9, 201.27, 18.89, 136.16, 0.2448],
  [49.52, 206.57, 21.11, 138.57, 0.2458],
  [47.86, 211.51, 23.23, 141.12, 0.2468],
  [45.95, 216.1, 25.23, 143.83, 0.2478],
  [43.84, 220.32, 27.11, 146.69, 0.2488],
  [41.54, 224.2, 28.85, 149.71, 0.2498],
  [39.09, 227.76, 30.43, 152.89, 0.2508],
  [36.49, 231.04, 31.85, 156.23, 0.2518],
  [33.78, 234.05, 33.08, 159.71, 0.2529],
  [30.97, 236.83, 34.13, 163.33, 0.2539],
  [28.08, 239.4, 34.98, 167.06, 0.2549],
  [25.11, 241.79, 35.61, 170.89, 0.2559],
  [22.07, 244.02, 36.02, 174.8, 0.2569],
  [18.98, 246.11, 36.21, 178.74, 0.2579],
  [15.84, 248.07, 36.17, 182.69, 0.2589],
  [12.67, 249.93, 35.9, 186.63, 0.26],
  [9.47, 251.7, 35.41, 190.51, 0.261],
  [6.25, 253.39, 34.7, 194.31, 0.262],
  [3.06, 255.02, 33.78, 198.01, 0.263],
  [0.08, 256.59, 32.67, 201.58, 0.264],
  [-3.19, 258.11, 31.36, 205.01, 0.2651],
  [-6.56, 259.6, 29.89, 208.29, 0.2661],
  [-9.95, 261.06, 28.25, 211.42, 0.2671],
  [-13.36, 262.5, 26.46, 214.38, 0.2681],
  [-16.77, 263.94, 24.53, 217.19, 0.2692],
  [-20.2, 265.38, 22.49, 219.84, 0.2702],
  [-23.63, 266.84, 20.33, 222.35, 0.2712],
  [-27.06, 268.32, 18.07, 224.71, 0.2722],
  [-30.5, 269.84, 15.72, 226.94, 0.2733],
  [-33.94, 271.41, 13.29, 229.03, 0.2743],
  [-37.38, 273.06, 10.79, 231.01, 0.2753],
  [-40.81, 274.81, 8.23, 232.87, 0.2764],
  [-44.23, 276.67, 5.63, 234.63, 0.2774],
  [-47.64, 278.7, 3.01, 236.29, 0.2784],
  [-51.03, 280.93, 0.51, 237.86, 0.2795],
  [-54.39, 283.44, -2.13, 239.35, 0.2805],
  [-57.71, 286.3, -4.98, 240.75, 0.2815],
  [-60.98, 289.64, -7.87, 242.08, 0.2826],
  [-64.18, 293.64, -10.79, 243.34, 0.2836],
  [-67.27, 298.54, -13.74, 244.54, 0.2846],
  [-70.21, 304.73, -16.72, 245.67, 0.2857],
  [-72.89, 312.73, -19.72, 246.74, 0.2867],
  [-75.21, 323.22, -22.74, 247.76, 0.2878],
  [-76.94, 336.81, -25.78, 248.72, 0.2888],
  [-77.84, 353.25, -28.84, 249.63, 0.2898],
  [-77.72, 10.73, -31.91, 250.48, 0.2909],
  [-76.61, 26.63, -35, 251.28, 0.2919],
  [-74.73, 39.49, -38.1, 252.03, 0.293],
  [-72.32, 49.37, -41.21, 252.72, 0.294],
  [-69.57, 56.91, -44.33, 253.35, 0.2951],
  [-66.6, 62.77, -47.46, 253.91, 0.2961],
  [-63.48, 67.45, -50.59, 254.4, 0.2972],
  [-60.26, 71.28, -53.73, 254.8, 0.2982],
  [-56.98, 74.5, -56.87, 255.09, 0.2992],
  [-53.65, 77.27, -60.02, 255.24, 0.3003],
  [-50.28, 79.71, -63.16, 255.22, 0.3013],
  [-46.89, 81.9, -66.3, 254.97, 0.3024],
  [-43.48, 83.89, -69.44, 254.38, 0.3034],
  [-40.05, 85.72, -72.56, 253.27, 0.3045],
  [-36.62, 87.45, -75.66, 251.33, 0.3055],
  [-33.19, 89.08, -78.7, 247.89, 0.3066],
  [-29.75, 90.64, -81.65, 241.41, 0.3076],
  [-26.32, 92.15, -84.32, 227.6, 0.3087],
  [-22.88, 93.63, -86.11, 195.65, 0.3098],
  [-19.46, 95.09, -85.7, 150.83, 0.3108],
  [-16.04, 96.53, -83.5, 126.26, 0.3119],
  [-12.63, 97.97, -80.71, 115.62, 0.3129],
  [-9.23, 99.43, -77.72, 110.39, 0.314],
  [-5.85, 100.9, -74.65, 107.55, 0.315],
  [-2.49, 102.4, -71.54, 105.93, 0.3161],
  [0.66, 103.94, -68.4, 105.01, 0.3171],
  [3.71, 105.52, -65.26, 104.54, 0.3182],
  [6.9, 107.17, -62.11, 104.37, 0.3193],
  [10.11, 108.88, -58.96, 104.41, 0.3203],
  [13.3, 110.68, -55.81, 104.61, 0.3214],
  [16.46, 112.57, -52.65, 104.94, 0.3224],
  [19.58, 114.57, -49.51, 105.36, 0.3235],
  [22.65, 116.69, -46.37, 105.87, 0.3246],
  [25.66, 118.96, -43.23, 106.45, 0.3256],
  [28.6, 121.4, -40.1, 107.09, 0.3267],
  [31.47, 124.02, -36.98, 107.8, 0.3277],
  [34.24, 126.86, -33.87, 108.56, 0.3288],
  [36.92, 129.93, -30.77, 109.37, 0.3299],
  [39.46, 133.27, -27.69, 110.24, 0.3309],
  [41.87, 136.91, -24.62, 111.16, 0.332],
  [44.11, 140.86, -21.56, 112.13, 0.3331],
  [46.16, 145.15, -18.53, 113.16, 0.3341],
  [47.99, 149.81, -15.51, 114.24, 0.3352],
  [49.58, 154.81, -12.52, 115.39, 0.3363],
  [50.88, 160.16, -9.56, 116.6, 0.3373],
  [51.88, 165.8, -6.62, 117.87, 0.3384],
  [52.54, 171.67, -3.72, 119.22, 0.3395],
  [52.85, 177.69, -0.85, 120.64, 0.3405],
  [52.81, 183.74, 1.65, 122.15, 0.3416],
];
function celestial(minute) {
  const i = Math.floor(minute / 15),
    u = minute / 15 - i,
    a = horizonSamples[i],
    b = horizonSamples[i + 1];
  function direction(row, j) {
    const alt = (row[j] * Math.PI) / 180,
      az = (row[j + 1] * Math.PI) / 180;
    return new T.Vector3(
      Math.cos(alt) * Math.sin(az),
      Math.sin(alt),
      -Math.cos(alt) * Math.cos(az),
    );
  }
  return {
    sun: direction(a, 0).lerp(direction(b, 0), u).normalize(),
    moon: direction(a, 2).lerp(direction(b, 2), u).normalize(),
    phase: a[4] * (1 - u) + b[4] * u,
  };
}
const skyCode = `
uniform float clock, day, dawn, clouds, glint, motion, haze;
uniform vec3 lightDir,moonDir;uniform float lunar;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fb(vec2 p){
 float s=0.,a=.51;
 for(int i=0;i<5;i++){s+=a*noise2(p);p=mat2(1.6,1.23,-1.23,1.6)*p+7.;a*=.49;}
 return s;
}
vec3 horizon(){return mix(mix(vec3(.12,.205,.32),vec3(.73,.84,.88),day),vec3(.98,.72,.72),dawn);}
vec3 sunlight(){return mix(mix(vec3(.7,.86,1.),vec3(1.,.97,.83),day),vec3(1.,.83,.71),dawn);}
vec3 sky(vec3 d){
 float y=max(0.,d.y),s=max(dot(d,lightDir),0.);
 vec3 zen=mix(vec3(.014,.038,.095),vec3(.19,.47,.74),day);
 vec3 c=mix(horizon(),zen,1.-exp(-y*4.));
 c+=sunlight()*(pow(s,18.)*.23+pow(s,360.)*.32+smoothstep(.99977,.99983,s))*smoothstep(-.04,.01,lightDir.y);
 return c;
}
`;
export const waveCode = `
float wave(vec2 p,float t){
 return .39*sin(dot(p,vec2(.34,-.29))+t*1.53)+.21*sin(dot(p,vec2(.16,-.64))+t*1.94)+.085*sin(dot(p,vec2(.96,-.3))+t*2.8);
}
`;
// Continuous water film on both meshes. Match the same position, wave,
// exposure and noise phase on either side of the depth-buffer intersection.
export const swashCode = `
float foamSeed(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+17.19);
 return fract((q.x+q.y)*q.z);
}
float foamNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(foamSeed(i),foamSeed(i+vec2(1.,0.)),f.x),
   mix(foamSeed(i+vec2(0.,1.)),foamSeed(i+1.),f.x),f.y);
}
vec3 surfFilm(vec3 base,vec2 p,float shoal,float reach,float time,float motionFactor,float sy){
 float d=shoal-reach;
 if(abs(d)>8.)return base;
 float w=wave(p,time)*motionFactor;
 float a=d+w*.86/(sy*.206);
 vec2 drift=p+vec2(.20,-.47)*time;
 float folds=foamNoise(drift*2.7);
 float bubbles=.41*foamNoise(drift*8.+folds)+.34*foamNoise(p*19.+folds+time)+.25*foamNoise(p*43.-time);
 float fringe=a+.83*(folds-.5)+.54*(bubbles-.5);
 float lip=1.-smoothstep(.05,.57,abs(fringe));
 float lace=smoothstep(.31,.77,bubbles+.19*(folds-.5));
 float mist=1.-smoothstep(.36,2.2,abs(fringe-.29));
 vec3 film=mix(vec3(.076,.114,.145),vec3(.51,.62,.69),clamp(lip*(.26+.5*bubbles)+lace*(.45+.38*mist),0.,1.));
 return mix(base,film,1.-smoothstep(.91,3.18,abs(a)));
}
`;
const sharedVertex =
  "varying vec3 point;void main(){point=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);}";
// Hull centres are in scene coordinates. The last two components encode
// heading and scale. Undo the map's Z compression before measuring the keel.
export function hullContactCode(count, scaleZ) {
  return `
 uniform vec4 hulls[${count}];
 float keelRadius(vec2 delta,vec2 heading){
   vec2 local=delta*vec2(1.,${(1/scaleZ).toFixed(8)})/max(.0001,dot(heading,heading));
   float along=dot(local,heading)/6.65;
   float across=dot(local,vec2(heading.y,-heading.x))/2.12;
   return length(vec2(along,across*(1.+.27*along*along)));
 }
 `;
}

export function createCinema({
  live, showQueue, waiting,
  dadengEdge,
  tideBands,
  preflight,
  boarding,
  lieyu,
  moving,
  ship,
  lin,
  south,
  locations,
  scene,
  renderer,
  controls,
  win,
  fleet,
  air,
  tanks,
  cliff,
  north,
  height,
  sun,
  hemi,
  smooth,
  beachZ,
  render,
}) {
  const $ = (s) => win.document.querySelector(s),
    V = (...v) => new T.Vector3(...v);
  const camera = new T.PerspectiveCamera(49, 1, 0.35, 7200);
  const formations = formationLayer(scene,moving);
  const updatePeople=infantryDetail([...moving,...boarding,{group:waiting}],scene.scale);
  let bank;
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enabled = false;
  orbit.zoomToCursor = true;
  orbit.zoomSpeed = 1.85;
  orbit.minDistance = 2.8;
  orbit.maxDistance = 800;
  orbit.maxPolarAngle = 1.52;
  orbit.screenSpacePanning = false;
  let free = false,
    active = false;
  orbit.addEventListener("start", () => {
    if (active) {
      free = true;
      $("#follow").textContent = "回到導覽";
    }
  });
  orbit.addEventListener("change", () => {
    if (active && free) render();
  });
  const root = new T.Group();
  root.scale.set(1, 1 / scene.scale.y, 1 / scene.scale.z);
  scene.add(root);
  const uniforms = Object.fromEntries(
    ["clock", "day", "dawn", "clouds", "glint", "motion", "haze"].map((k) => [
      k,
      { value: 0 },
    ]),
  );
  uniforms.moonDir = { value: V(0, -1, 0) };
  uniforms.lunar = { value: 0 };
  uniforms.underway={value:0};
  uniforms.squall = {value:0};
  uniforms.footfalls = {value:Array.from({length:24},()=>new T.Vector4())};
  uniforms.stepCount = {value:0};
  uniforms.drop = { value: 0 };
  uniforms.lightDir = { value: V(1, 0.1, 0) };
  function surface(geometry, vertexShader, frag) {
    const obj = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader: skyCode + "varying vec3 point;" + frag,
        side: T.DoubleSide,
      }),
    );
    obj.frustumCulled = false;
    root.add(obj);
    return obj;
  }
  const dome = surface(
    new T.SphereGeometry(4900, 32, 18),
    sharedVertex,
    `
 void main(){
 vec3 d=normalize(point-cameraPosition);
 vec3 c=sky(d);
 if(moonDir.y>0.&&d.y>0.){
 vec3 towardSun=normalize(lightDir-moonDir*dot(lightDir,moonDir));
 vec2 disk=vec2(dot(d,towardSun),dot(d,cross(towardSun,moonDir)))/.012;
 float rr=dot(disk,disk);
 if(rr<1.&&dot(d,moonDir)>0.){
 float lit=2.*sqrt(lunar*(1.-lunar))*disk.x+(2.*lunar-1.)*sqrt(1.-rr);
 c+=vec3(.92,.93,.84)*smoothstep(-.035,.035,lit)*(1.-day*.8);
 }
 }
 vec2 uv=d.xz/(max(d.y,0.)+.085);
 vec2 drift=uv*1.37+clock*vec2(.076,-.042);float n=.7*fb(drift)+.3*fb(drift*1.8-vec2(.13,.095)*clock);
 float cloud=smoothstep(.55-clouds*.24,.84-clouds*.19,n)*smoothstep(.005,.1,d.y)*min(1.,clouds*3.);
 vec3 shade=mix(vec3(.066,.106,.17),vec3(.52,.61,.7),day)+sunlight()*(.86-n)*(.28+day+dawn);
 float veil=fb(drift*vec2(.64,1.84)+clock*.015);
 vec3 rose=mix(vec3(.51,.43,.69),vec3(.97,.54,.65),smoothstep(.17,.73,veil));
 vec3 silk=mix(rose,vec3(1.,.84,.66),smoothstep(.44,.83,n+.17*veil));
 float band=dawn*(1.-smoothstep(.18,.72,d.y));
 c=mix(c,mix(vec3(.49,.49,.75),silk,.78),band*(.29+.48*veil)*clouds);
 shade=mix(shade,silk*(.83+.22*veil),band*.91);
 c=mix(c,shade,cloud);
 vec2 cell=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*142.;
 float star=hash(floor(cell));
 float spark=1.-smoothstep(.025,.19+.14*fract(star*791.),length(fract(cell)-.5));
 c+=vec3(.88,.93,1.)*spark*step(.979,star)*(.78+.19*sin(clock*1.6+star*931.))*(1.-day)*(1.-dawn)*smoothstep(.006,.095,d.y)*(1.-.86*cloud);
 gl_FragColor=vec4(c,1.);
 }`,
  );
  const grid = new T.PlaneGeometry(2, 2, 240, 240);
  grid.rotateX(-Math.PI / 2);
  const pos = grid.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const spread = (a) => a * (86 + 2600 * Math.pow(a, 4));
    pos.setXYZ(i, spread(pos.getX(i)), 0, spread(pos.getZ(i)));
  }

  uniforms.flotation={value:new Float32Array(fleet.length)};
  uniforms.hulls = {
    value: Array.from({ length: fleet.length }, () => new T.Vector4(0,0,0,0)),
  };
  for (const band of tideBands) band.material.uniforms.hulls = uniforms.hulls;
  uniforms.coastTint = { value: 1 };
  // Share the exposed sand distance with the tidal ribbon. Its unit is a
  // terrain grid cell, whereas the ocean shader operates in scene units.
  uniforms.tidalReach = tideBands[0].material.uniforms.reach;
  const tidalEdge = new Float32Array(512 * 4);
  for (let i = 0; i < 512; i++) {
    const z = beachZ(i) * scene.scale.z;
    tidalEdge[4 * i] = z;
    const slope = (beachZ(Math.min(511,i+2))-beachZ(Math.max(0,i-2)))*.25;
    tidalEdge[4*i+1] = scene.scale.z * Math.hypot(1,Math.min(1.25,Math.abs(slope)));
  }
  const beachTexture = new T.DataTexture(
    tidalEdge,
    512,
    1,
    T.RGBAFormat,
    T.FloatType,
  );
  beachTexture.needsUpdate = true;
  uniforms.tidalEdge = { value: beachTexture };
  const strand=tideBands.find(b=>b.userData.dadeng);
  const map=strand.material.uniforms.coastMap.value;
  uniforms.dockField={value:map};
  uniforms.dockBounds={value:new T.Vector4(strand.position.x,strand.position.z,map.image.width,map.image.height)};
  const ocean = surface(
    grid,
    `uniform float clock,motion,drop,squall;uniform vec4 hulls[${fleet.length}];uniform float flotation[${fleet.length}];` +
      waveCode +
      sharedVertex.replace(
        "gl_Position=",
        "float waveLOD=1.-smoothstep(34.,128.,distance(point.xz,cameraPosition.xz));point.y=-.52-drop+wave(point.xz,clock*motion)*motion*(.69+.31*squall)*waveLOD;" +
        `if(squall>.0 && waveLOD>.0){
          for(int i=0;i<${fleet.length};i++){
            vec2 diff=(point.xz-hulls[i].xy)*vec2(1.,${1/scene.scale.z});
            vec2 axis=hulls[i].zw;
            float k2=dot(axis,axis);
            if(k2<.001 || dot(diff,diff)>100.*k2)continue;
            vec2 local=vec2(dot(diff,axis)/7.,dot(diff,vec2(axis.y,-axis.x))/2.6)/k2;
            float blend=(1.-smoothstep(.52,1.43,length(local)))*squall;
            point.y=mix(point.y,flotation[i]+.04*sqrt(k2),blend*.86);
          }
        }gl_Position=`,
      ),
    waveCode + swashCode +
      `
 ${hullContactCode(fleet.length,scene.scale.z)}
 uniform vec4 footfalls[24];
 uniform int stepCount;
 uniform float squall,underway;
 uniform sampler2D dockField;
 uniform vec4 dockBounds;
 uniform sampler2D tidalEdge; uniform float coastTint,tidalReach;
 void main(){
 vec3 v=normalize(cameraPosition-point);
 float dist=distance(point,cameraPosition),t=clock*motion;
 vec2 p=point.xz;
 // World-anchored wind streaks. Filter each wavelength independently as
 // its projected footprint approaches a pixel, including the distant horizon.
 float footprint=length(fwidth(p));
 vec2 wind=mat2(.936,.352,-.352,.936)*p;
 vec2 drift=wind+vec2(.21,-.62)*t;
 float longWave=fb(drift*vec2(.014,.031));
 vec2 q=drift+vec2(8.5,-5.3)*(longWave-.5);
 float shift=fb(mat2(.78,.626,-.626,.78)*q*vec2(.053,.093));
 q+=vec2(-1.62,4.4)*(shift-.5);
 float fine=1.-smoothstep(.16,1.32,footprint);
 float mid=1.-smoothstep(.66,4.8,footprint);
 // Independent oblique octaves, with no periodic pair of intersecting sine waves.
 float chop=fb(q*vec2(.19,.61))-.49;
 float roll=fb(mat2(.91,-.414,.414,.91)*q*vec2(.073,.243)+17.33)-.49;
 float spark=noise2(mat2(.83,.558,-.558,.83)*q*vec2(.66,2.24))-.5;
 float ripple=.65+mid*(chop+.35*roll)+fine*.27*spark;
 vec2 slope=vec2(.21*(longWave-.5)+.18*roll,.28*(shift-.5)-.38*roll);
 slope+=mid*vec2(.18*chop-.13*roll,.54*chop+.23*roll);
 slope+=fine*vec2(.115*spark,.21*spark);
 float crest=.39*sin(dot(p,vec2(.34,-.29))+t*1.53)+.21*sin(dot(p,vec2(.16,-.64))+t*1.94);
 // At distance the mesh is flat. Wind shear breaks the repeated analytic peaks.
 float offshoreBlend=smoothstep(18.,86.,dist);
 float windBreak=.31*sin(dot(q,vec2(.082,.55))+t*.74+shift*5.6)+.72*chop+.39*roll;
 crest=mix(crest,windBreak,offshoreBlend);
 slope+=squall*vec2(.27*roll+.22*chop,.35*chop+.31*crest);
 float stepLight=0.;
 if(stepCount>0 && dist<65.){
   for(int j=0;j<24;j++){
     if(j>=stepCount)break;
     vec4 foot=footfalls[j];
     vec2 delta=p-foot.xy;
     if(dot(delta,delta)>1.)continue;
     vec2 drift=delta+vec2(.34,-.72)*foot.z;
     float churn=noise2(p*16.+foot.w+foot.z*3.);
     float foam=exp(-dot(drift*vec2(1.65,1.),drift*vec2(1.65,1.))/(.012+foot.z*.28));
     float envelope=foam*smoothstep(.21,.83,churn+.22*spark)*(1.-smoothstep(.06,.31,foot.z));
     slope+=vec2(churn-.5,spark-.5)*envelope*.65;
     stepLight+=envelope*.92;
   }
 }
 vec3 n=normalize(vec3(-slope.x*motion,1.,-slope.y*motion));
 vec3 r=reflect(-v,n);
 float fresnel=pow(1.-max(0.,dot(v,n)),3.);
 vec3 sea=mix(vec3(.016,.061,.104),vec3(.139,.195,.227),day);
 vec3 c=mix(sea*(.69+.37*ripple+.18*longWave+.09*shift),mix(horizon(),sky(r),.23),.12+.46*fresnel);
 float hot=max(0.,dot(r,lightDir));
 c+=sunlight()*glint*pow(hot,35.)*.145*smoothstep(0.,.08,lightDir.y);

 float swell=(chop*2.8+roll*1.6)*mid;
 c+=vec3(.074,.072,.068)*smoothstep(.64,1.,swell)*smoothstep(.56,.85,ripple)*day;
 float nearestKeel=4.,wake=0.;
 // Distort reflections of the nearest hulls along the reflected view ray.
 for(int i=0;i<${fleet.length};i++){
 vec2 rel=hulls[i].xy-p;
 vec2 heading=hulls[i].zw;
 float k=length(heading);
 if(k<.01) continue;
 float forward=dot(rel,normalize(-v.xz));
 float side=abs(dot(rel,normalize(vec2(v.z,-v.x)))+slope.x*forward*.31);
 float vertical=forward*max(.025,v.y+.29*slope.y);
 float mask=(1.-smoothstep(3.*k,6.*k+.01,side))*(1.-smoothstep(6.*k,13.*k+.01,vertical))*step(.1,forward)*step(.01,k);
 c=mix(c,vec3(.065,.043,.049)+.025*ripple,mask*.73);
 if(underway>0. && dot(rel,rel)<625.*k*k){
   vec2 local=rel*vec2(1.,${(1/scene.scale.z).toFixed(8)})/(k*k);
   float aft=dot(local,heading)-3.4;
   float lateral=abs(dot(local,vec2(heading.y,-heading.x))+.73*chop+.4*roll);
   float plume=smoothstep(.09,.79,ripple+.26*spark)*exp(-lateral*lateral/(1.6+.91*max(0.,aft)));
   float ridge=1.-smoothstep(.045,.88+.087*max(0.,aft),abs(lateral-1.45-.235*aft-.43*roll)+.39*spark);
   ridge=max(ridge,plume*1.24);
   float bow=1.-smoothstep(.06,.76,abs(lateral-1.7-.19*min(0.,aft+7.)));
   float wash=bow*smoothstep(-10.8,-8.6,aft)*(1.-smoothstep(-1.,2.,aft));
   wake=max(wake,max(.87*wash,ridge*smoothstep(-1.,1.2,aft)*(1.-smoothstep(5.,21.,aft))));
 }
 if(dot(rel,rel)<144.*k*k) nearestKeel=min(nearestKeel,keelRadius(rel,heading));
 }
 // Interpolate the height and local shore slope without float-linear extensions.
 float shoreX=clamp(p.x,0.,510.999);
 vec2 indexUV=vec2((floor(shoreX)+.5)/512.,.5);
 vec2 shore=mix(texture2D(tidalEdge,indexUV).rg,
                texture2D(tidalEdge,indexUV+vec2(1./512.,0.)).rg,fract(shoreX));
 float offshore=shore.x-p.y-shore.y*tidalReach;
 float coastWindow=smoothstep(125.,173.,p.x)*(1.-smoothstep(460.,505.,p.x));
 float shallows=(1.-smoothstep(2.,49.,abs(offshore)))*coastWindow;
 float silt=(1.-smoothstep(1.,18.,abs(offshore)+4.*(shift-.5)));
 vec3 shelf=mix(vec3(.165,.255,.282),vec3(.304,.312,.277),silt*.69);
 c=mix(c,shelf*(.64+ripple*.49),coastTint*shallows*(.1+.48*day));
 // Broken wave trains advance landward and disappear below the pixel footprint.
 float phase=offshore*1.27+t*1.33+shift*2.9+.58*sin(.19*p.x)+ripple;
 float resolving=1.-smoothstep(1.2,3.12,fwidth(phase));
 float breaking=smoothstep(.57,.98,sin(phase))*smoothstep(.34,.79,ripple);
 float wash=smoothstep(-1.5,1.6,offshore)*(1.-smoothstep(4.,21.,offshore));
 vec3 spindrift=mix(vec3(.14,.17,.21),vec3(.72,.754,.742),day);
 c=mix(c,spindrift,coastWindow*wash*(.08+.64*breaking*resolving));
 // Water darkens at the hull. Small patches of foam hug the moving waterline.
 c*=.63+.37*smoothstep(.61,1.54,nearestKeel);
 float froth=1.-smoothstep(.035,.24,abs(nearestKeel-1.07+.24*(shift-.5)));
 c=mix(c,spindrift,froth*motion*smoothstep(.42,.92,ripple)*.58);
 // Foam forms on exposed crests, breaks into flecks and fades downwind.
 float breakers=smoothstep(.32,.59,crest+.16*roll+.12*chop)*smoothstep(.38,.82,ripple+.3*spark);
 float lacing=noise2(q*vec2(3.5,9.)+vec2(t,-t));
 float cap=breakers*(.56+.36*mid)*smoothstep(.21,.65,shift+.23*chop);
 float surge=1.-smoothstep(.05,.62,abs(nearestKeel-1.08+.52*chop));
 vec3 whitewater=mix(vec3(.34,.41,.48),vec3(.77,.81,.8),day);
 c=mix(c,whitewater,clamp(motion*squall*((1.-smoothstep(105.,380.,dist))*((cap+.44*smoothstep(.14,.46,crest+spark*.27+.12*chop))*(.38+.78*lacing))+surge*smoothstep(.26,.94,ripple)*.78),0.,.88));
 c=mix(c,whitewater,clamp(underway*wake*(.48+.52*smoothstep(.19,.79,lacing+.36*chop)),0.,.96));
 // Both sides of the advancing waterline sample the same shore distance.
 vec2 beachUV=(p/vec2(1.,${scene.scale.z})-dockBounds.xy)/dockBounds.zw+.5;
 if(min(beachUV.x,beachUV.y)>0. && max(beachUV.x,beachUV.y)<1.){
   float shoal=texture2D(dockField,vec2(beachUV.x,1.-beachUV.y)).r*51.;
   c=surfFilm(c,p,shoal,(.47-point.y/${scene.scale.y})/.206,t,0.,${scene.scale.y});
 }
 float frothGrain=.5*noise2(p*12.+t)+.3*noise2(p*27.-t)+.2*noise2(p*52.);
 float bowWash=1.-smoothstep(.025,.38,abs(nearestKeel-1.09+.49*(frothGrain-.5)));
 c=mix(c,vec3(.55,.65,.71),underway*clamp(.54*bowWash+.75*wake,0.,1.)*smoothstep(.26,.77,frothGrain));
 c+=vec3(.108,.155,.19)*min(1.,stepLight)*motion;
 c=mix(c,horizon(),smoothstep(270.,1650.,dist)*(.68+haze*.3));
 gl_FragColor=vec4(c,1.);
 }`,
  );
  const mist = new T.FogExp2();
  const baseH = hemi.intensity;
  let oldSun;
  const viewpoints = {
    lieyu: [-287, 570, 85, 3.4, "烈嶼"],
    pondEast: [868, 284, 92, 3.3, "東半島"],
    island: [581, 372, 326, 4.3, "全島"],
  };
  let front = false, troops = false, inspection = null;
  function setFront(on) {
    front = on;
    $("#front").setAttribute("aria-pressed",String(on));
    $("#front").textContent = on ? "返回導覽" : "三路全景";
    routes.style.display = on ? "block" : "none";
  }
  function switchMode(on) {
    troops = false;
    inspection = null;
    setFront(false);
    active = on;
    free = false;
    orbit.enabled = on;
    controls.enabled = !on;
    win.document.body.classList.toggle("cinema", on);
    $("#cinema").textContent = on ? "戰略地圖" : "沉浸視角";
    $("#cinema").setAttribute("aria-pressed", String(on));
  }
  const world = (p) => p.clone().multiply(scene.scale);
  function guide(s, land, seconds) {
    const target = V(),
      offset = V();
    let title;
    if (s >= 10 && s < 16) {
      const tank = world(tanks[0].position),
        boat = world(fleet[12].o.position);
      target.lerpVectors(tank, boat, 0.43);
      target.y += 5;
      const span = tank.distanceTo(boat);
      offset.set(
        Math.max(86, span * 0.81),
        Math.max(38, span * 0.42),
        Math.max(42, span * 0.55),
      );
      title = "嚨口戰車排";
    } else if (s < 16 || (s >= 63 && s < 70)) {
      const i = s < 16 ? 7 : 1,
        boat = fleet[i].o,
        scale =
          s < 16
            ? Math.max(1.05, 1.95 / camera.aspect)
            : Math.max(0.8, boat.scale.x);
      target.copy(world(boat.position));
      target.y += 4 * scale;
      const a =
        s < 16
          ? 0.64 + (boat.rotation.y + 1.1 - 0.038 * s - 0.64) * smooth(s / 6)
          : boat.rotation.y + 0.9;
      offset
        .set(-Math.sin(a) * 42, 8 + 8 * smooth((s - 10) / 6), -Math.cos(a) * 42)
        .multiplyScalar(scale);

      // Establish the shore columns before following the sailboats.
      if (s < 6) {
        const shore = 1 - smooth((s - 1) / 5);
        target.x += 4 * shore;
        target.z -= 13 * shore;
        target.y -= 4 * shore;
        offset.y += 15 * shore * scale;
        offset.z -= 6 * shore * scale;
      }
      if (s > 65 && s < 70) {
        const u = smooth((s - 65) / 2);
        target.lerp(world(V(225, 3, beachZ(225) + 7)), u);
        offset.lerp(V(22, 17, 33), u);
      }
      title =
        s < 4.2
          ? "三地登船"
          : s < 16
            ? "渡海船隊"
            : "共軍第246、259團各2個連增援";
    } else if (s < 37) {
      const slide = smooth((((s - 16) * 69.8) / 47 - 2) / 28);
      target
        .copy(world(V(349, 5, 210)))
        .lerp(world(V(north[0], 5, north[1])), slide);
      offset.set(56, 55, -113);
      title = "北岸灘頭";
    } else if (s < 42.65) {
      const hull = world(ship.position),
        boats = world(fleet[7].o.position);
      const u = live ? smooth((s - 38.1) / 4.55) : smooth((s - 39.1) / 2.18);
      target.lerpVectors(hull, boats, 0.045 + 0.94 * u);
      target.y += 5;
      offset
        .set(
          22 + 16 * u,
          23 + 28 * u + 70 * Math.sin(Math.PI * u),
          -87 - 52 * Math.sin(Math.PI * u),
        )
        .multiplyScalar(Math.max(1, 1.45 / camera.aspect));
      title = u < 0.5 ? "中榮艦 · 外海砲擊" : "灘頭船隊";
    } else if (s < 47 || (s >= 71 && s < 76)) {
      target.copy(world(air[0].position));
      target.y -= 6;
      target.x -= 9;
      offset.set(26, 16, -40);
      if (s < 47) {
        const u = smooth((s - 42.65) / 1.6);
        target.lerp(world(V(321, 11, 148)), u * 0.85);
        offset.lerp(V(170, 109, -78), u);
      }
      if (s >= 71) {
        target.copy(world(V(162, 15, 44)));
        offset.set(74, 64, -106);
      }
      title = s >= 71 ? "空中支援 · 落彈示意" : "空中支援";
    } else if (s < 63) {
      target.copy(world(tanks[0].position));
      target.y += 1.7;
      offset.set(9.2, 5.1, 12.5);
      title = "戰車排";
    } else {
      const [x, z] =
        s < 70
          ? [222, beachZ(222)]
          : s < 79
            ? north
            : [cliff[0], cliff[1] + 6 - 12 * smooth((s - 79) / 4)];
      target.copy(world(V(x, height(x, z) + 6, z)));
      offset.set(26, 34, -76);
      if (s > 83) offset.multiplyScalar(1 - 0.31 * smooth((s - 83) / 2.8));
      title = s < 70 ? "夜間增援" : "北山";
    }
    // Move the lens to the formation instead of scaling up bodies and weapons.
    if (!front && !troops && !inspection && land) {
      const landing=s<10 || (s>=63 && s<70);
      const ground=(s>=16 && s<37)||(s>=53 && s<63)||(s>=70 && s<71)||(s>=76 && s<83);
      if(landing){
        const k=s<10?7:1;
        const g=boarding[k].group;
        const man=g.children[0];
        if(g.visible && man.visible){
          target.copy(world(man.position.clone().multiplyScalar(g.scale.x).add(g.position)));
          target.y+=.6;
          const rise = s<10 ? smooth((s-3)/5) : .25;
          offset.set(-9,6.4+4*rise,12+6*rise);
          title=s<4.2?"共 251團 · 登船":s<10?"共 251團 · 渡海":"共 246、259團 · 增援";
        }
      } else if(ground){
        const unit=s<37?moving[s<25?0:1]:moving.find(u=>u.tag.el.textContent.includes("118師"));
        if(unit?.group.visible){
          const g=unit.group;
          target.copy(world(g.position));
          target.y=(land.surface(g.position.x,g.position.z)||0)*scene.scale.y+.8;
          offset.set(s<37?9:-10,11.5,16).multiplyScalar(Math.min(1.22,Math.max(.78,win.innerHeight/900)));
          title=unit.tag.el.textContent;
        }
      }
    }
    if (inspection && land) {
      const [x,z,k,up,name] = inspection;
      target.copy(world(V(x, (land.surface(x,z) || 0) + .23, z)));
      offset.set(0, up, 2.6).multiplyScalar(k);
      title = name;
    } else if (troops) {
      const afloat = s < 16 || (s >= 63 && s < 70);
      const unit = afloat ? boarding[s < 16 ? 7 : 1] :
        moving.find(u => u.group.visible && u.enemy === (s < 47)) ??
        moving.find(u => u.group.visible);
      const group = unit?.group;
      const man = group?.children.find(m => m.visible);
      if (man) {
        target.copy(man.position).multiplyScalar(group.scale.x).add(group.position).multiply(scene.scale);
        target.y += .5;
        offset.set(-5, 9, 13).multiplyScalar(Math.min(1.35, Math.max(.84, win.innerHeight / 640)));
        title = afloat ? (s<16?"共 251團 · 登船部隊":"共 246、259團 · 增援") : unit.tag.el.textContent+" · 低空跟隨";
      }
    } else if (front) {
      target.copy(world(V(292, 3, 205)));
      offset.set(-59, 148, 183).multiplyScalar(Math.max(1,1.63*win.innerHeight/win.innerWidth));
      title = "三路全景";
      if (live && s < 16) {
        target.copy(world(fleet[7].o.position));
        offset.set(-28, 53, 61);
        title = "船隊全景";
      }
    }
    if (live && !front && !troops && !inspection) {
      // Cut on the original action cues, independent of playback speed and seeking.
      const fit = Math.max(1,1.36/camera.aspect);
      if (seconds >= 10 && seconds < 13.5) {
        const secondary = seconds>=12.32;
        target.copy(world(tanks[secondary?1:0].position));
        target.y += .82;
        title = secondary ? "嚨口 · 64 號戰車" : "嚨口 · 66 號戰車";
        offset.set(4.2,1.52,2.6).multiplyScalar(Math.sqrt(fit));
      } else if (seconds >= 27 && seconds < 47) {
        offset.multiplyScalar(1+smooth((seconds-27)/2)*(1-smooth(seconds-46)));
      } else if (seconds >= 85 && seconds < 96) {
        const step = smooth((s-67.1)/2.65);
        target.copy(world(fleet[1].o.position));
        target.y+=1.8;
        target.lerp(world(V(220,2,35)),step);
        target.lerp(world(V(212,3,46)),.52*step);
        offset.set(-6,17,29).multiplyScalar(fit);
        title="共 246、259團 · 夜間增援";
      } else if (seconds >= 96 && seconds < 105) {
        target.copy(world(V(162,9,47)));
        if (camera.aspect < 1) target.lerp(world(V(185,9,62)),1-camera.aspect);
        offset.set(49,36,-63).multiplyScalar(fit**.63);
        title="北山 · P-47 空中支援示意";
      } else if (seconds >= 105 && seconds < 112) {
        target.copy(world(V(north[0],height(...north)+1,north[1])));
        target.z-=4*smooth((seconds-108)/4);
        offset.set(-9,14,24).multiplyScalar(Math.sqrt(fit));
        title="北山 · 村落交戰";
      } else if (seconds >= 112) {
        target.copy(world(V(cliff[0],height(cliff[0],cliff[1]-6)+7.3,cliff[1]-6)));
        offset.set(13.5,17.7,-39.5).multiplyScalar(fit);
        title="北山斷崖";
      }
    }
    if (!free) {
      camera.position.copy(target).add(offset);
      orbit.target.copy(target);
      camera.lookAt(target);
    }
    camera.aspect = win.innerWidth / win.innerHeight;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return free ? "自由視角" : title;
  }
  // Use the live perspective camera, including manual orbit, pan and zoom.
  const overlay = win.document.createElement("div");
  overlay.id = "fieldLabels";
  overlay.setAttribute("aria-hidden", "true");
  win.document.body.append(overlay);
  const ns = "http://www.w3.org/2000/svg";
  const routes = win.document.createElementNS(ns,"svg");
  routes.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none";
  overlay.prepend(routes);
  // Soften only the area directly over a projected soldier, keeping the
  // route continuous and leaving the unit badges above the arrows.
  function svgNode(parent,tag,attrs={}){
    const node=win.document.createElementNS(ns,tag);
    for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
    parent.append(node);
    return node;
  }
  const defs=svgNode(routes,"defs");
  const focus=svgNode(defs,"radialGradient",{id:"troop-focus"});
  svgNode(focus,"stop",{offset:".48","stop-color":"#444"});
  svgNode(focus,"stop",{offset:"1","stop-color":"white","stop-opacity":"0"});
  const mask=svgNode(defs,"mask",{id:"troop-mask",maskUnits:"userSpaceOnUse",x:0,y:0,width:"100%",height:"100%"});
  svgNode(mask,"rect",{width:"100%",height:"100%",fill:"white"});
  const ribbonLayer=svgNode(routes,"g");
  const spots=[];
  function shieldTroops(W,H){
    if(front){ribbonLayer.removeAttribute("mask");return}
    ribbonLayer.setAttribute("mask","url(#troop-mask)");
    const p=V(),feet=V();
    let count=0;
    for(const {group} of moving){
      if(!group.visible)continue;
      for(const man of group.children){
        if(!man.visible)continue;
        p.copy(man.position).multiplyScalar(group.scale.x).add(group.position).multiply(scene.scale);
        feet.copy(p).project(camera);
        p.y+=.85;
        p.project(camera);
        if(Math.abs(p.x)>1.1||Math.abs(p.y)>1.1||Math.abs(p.z)>1)continue;
        const h=Math.abs(feet.y-p.y)*H/2;
        if(h<5)continue;
        const spot=spots[count]??=svgNode(mask,"ellipse",{fill:"url(#troop-focus)"});
        spot.setAttribute("cx",(1+p.x)*W/2);
        spot.setAttribute("cy",(2-p.y-feet.y)*H/4);
        spot.setAttribute("rx",h*.53);
        spot.setAttribute("ry",h*.88);
        spot.style.display="";
        count++;
      }
    }
    for(;count<spots.length;count++)spots[count].style.display="none";
  }
  const trails = moving.map(unit=>{
    const group=win.document.createElementNS(ns,"g");
    const colour=unit.enemy?"#e43520":"#1269d7";
    function layer(stroke,fill="none"){
      const node=win.document.createElementNS(ns,"path");
      node.setAttribute("fill",fill);
      node.setAttribute("stroke",stroke);
      node.setAttribute("stroke-linejoin","round");
      group.append(node);
      return node;
    }
    const edge=layer("#ffe6b5"),rim=layer("#ffe6b5","#ffe6b5");
    const path=layer(colour),head=layer("none",colour);
    ribbonLayer.append(group);
    return {unit,group,edge,rim,path,head};
  });
  function traceFront(s,W,H,landSurface){
    shieldTroops(W,H);
    for(const {unit,group,edge,rim,path,head} of trails){
      const points=[];
      if(unit.group.visible && (!unit.enemy||s<83)) for(const segment of unit.paths){
        if(!front && s>=segment.end)continue;
        if(s<=segment.start) break;
        const length=segment.c.getLength();
        if(length<.1)continue;
        const stop=smooth((s-segment.start)/(segment.end-segment.start));
        const from=front?0:Math.max(0,stop-17/length);
        for(let i=0;i<=32;i++){
          const p=segment.c.getPointAt(from+(stop-from)*i/32);
          p.y=(landSurface?.(p.x,p.z) ?? height(p.x,p.z))+.55;
          const q=world(p).applyMatrix4(camera.matrixWorldInverse);
          const depth=-q.z;
          if(depth<camera.near || depth>camera.far){points.length=0;continue}
          q.applyMatrix4(camera.projectionMatrix);
          const x=(1+q.x)*W/2,y=(1-q.y)*H/2;
          const last=points.at(-1);
          const step=last?Math.hypot(x-last.x,y-last.y):0;
          if(last && step<.25)continue;
          points.push({x,y,depth,distance:last?last.distance+step:0});
        }
      }
      const arrow=routeArrow(points,camera,W,H,live && front);
      group.style.display=arrow?"":"none";
      if(!arrow)continue;
      const {shaft,size}=arrow;
      const thin=live && front;
      const border=thin?.65:Math.max(1,Math.min(4,size*.065));
      const width=thin?Math.max(1.4,Math.min(2.6,W/580)):size;
      for(const stroke of [edge,path]){
        if(thin)stroke.setAttribute("stroke-dasharray","7 5");
        else stroke.removeAttribute("stroke-dasharray");
      }
      group.setAttribute("opacity",front?".91":".65");
      for(const node of [edge,path])node.setAttribute("d",shaft);
      for(const node of [rim,head])node.setAttribute("d",arrow.head);
      edge.setAttribute("stroke-width",width+border*2);
      path.setAttribute("stroke-width",width);
      rim.setAttribute("stroke-width",border*2);
    }
  }
  // Draw one path per side, anchored to actual world positions, not route samples.
  const insignia = ["#ff6747","#54afff","#78bfff"].map(fill=>{
    const node=win.document.createElementNS(ns,"path");
    node.setAttribute("fill",fill);
    node.setAttribute("stroke","#171916");
    node.setAttribute("stroke-width","1.25");
    node.setAttribute("stroke-linejoin","round");
    routes.append(node);
    return node;
  });
  function markFormations(s,W,H){
    const marks=["","",""];
    const point=V();
    const ahead=V();
    function mark(pos,side,dir){
      point.copy(pos).multiply(scene.scale);
      if(point.distanceTo(camera.position)<115) return;
      point.project(camera);
      if(Math.abs(point.z)>1||Math.abs(point.x)>.98||Math.abs(point.y)>.91) return;
      const x=Math.round((1+point.x)*W/2), y=Math.round((1-point.y)*H/2);
      // Project the direction through the live camera so turning the map also
      // turns the chevrons. Hold, surrender and aircraft retain their own marks.
      if(dir){
        ahead.copy(pos).multiply(scene.scale).addScaledVector(dir,2).project(camera);
        const dx=(ahead.x-point.x)*W, dy=(point.y-ahead.y)*H;
        const len=Math.hypot(dx,dy);
        if(len>.1 && Math.abs(ahead.z)<1){
          const ux=dx/len,uy=dy/len;
          const tipX=x+ux*12,tipY=y+uy*12;
          const corner=(back,wing)=>
            (tipX-ux*back-uy*wing).toFixed(1)+" "+(tipY-uy*back+ux*wing).toFixed(1);
          marks[side]+="M"+corner(0,0)+"L"+corner(10,5.5)+"L"+corner(7,0)+"L"+corner(10,-5.5)+"Z";
          return;
        }
      }
      marks[side]+="M"+x+" "+(y-(side===2?12:4))+
        (side===2?"l-6 -9h12z":"l-4 -6h8z");
    }
    for(const {group,enemy,paths} of moving){
      if(!group.visible || (enemy && s>=83)) continue;
      // Dot the actual visible formation at distances where a person spans a few pixels.
      if(live && $("#unitRings").checked && camera.position.distanceTo(orbit.target)>115){
        for(const man of group.children){
          if(!man.visible)continue;
          point.copy(man.position).multiplyScalar(group.scale.x).add(group.position)
            .multiply(scene.scale).project(camera);
          if(Math.abs(point.z)>1||Math.abs(point.x)>1||Math.abs(point.y)>1)continue;
          const x=Math.round((1+point.x)*W/2),y=Math.round((1-point.y)*H/2);
          marks[enemy?0:1]+="M"+x+" "+y+"h2.8v2.8h-2.8Z";
        }
      }
      mark(group.position,enemy?0:1,advanceDirection(paths,s,scene.scale));
    }
    for(const tank of tanks) if(tank.visible) mark(tank.position,1);
    for(const plane of air) if(plane.visible) mark(plane.position,2);
    insignia.forEach((node,i)=>node.setAttribute("d",marks[i]));
  }
  const labels = new Map();
  // Badge text is fixed per name. Measure once per viewport/font change.
  let metricsKey = "";
  win.document.fonts?.addEventListener("loadingdone", () => { metricsKey = ""; });
  let lastTime = -1,
    lieyuAnchor = 0;
  function annotate(s,landSurface) {
    const cut = Math.abs(s - lastTime) > 1;
    lastTime = s;
    const W = win.innerWidth,
      H = win.innerHeight;
    const key = W + "/" + H + "/" + win.devicePixelRatio;
    if (metricsKey !== key) {
      for (const el of labels.values()) el.badgeSize = null;
      metricsKey = key;
    }
    const showRoutes = !inspection && (front || !live);
    routes.style.display=showRoutes?"block":"none";
    if(showRoutes)traceFront(s,W,H,landSurface);
    if(front)markFormations(s,W,H);
    else for(const node of insignia)node.setAttribute("d","");
    const occupied = ["#lens", "header", "#environment", "footer"].map((q) =>
      $(q).getBoundingClientRect(),
    );
    const limit = occupied[3].top - 6;
    occupied.push({ left: 0, top: 0, right: Math.max(470,W*.35), bottom: H*.15 });
    const hudCount = occupied.length;
    if(front){
      occupied.push(...formationFootprints(scene,moving,camera,W,H,s));
      for(const {unit} of trails){
        if(!unit.group.visible || s>=83)continue;
        const p=world(unit.group.position).project(camera);
        if(Math.abs(p.z)>1)continue;
        const x=(1+p.x)*W*.5, y=(1-p.y)*H*.5;
        occupied.push({left:x-14,right:x+14,top:y-18,bottom:y+14});
      }
    }
    const shown = new Set();
    function place(name, pos, color, range = 420) {
      const p = world(pos);
      if (p.distanceTo(camera.position) > range) return;
      p.project(camera);
      const island = name === "大嶝島" && s >= 11 && s < 16 && !free;
      if (island) {
        p.x = T.MathUtils.clamp(p.x, -0.86, 0.82);
        p.y = T.MathUtils.clamp(p.y, -0.55, 0.56);
      }
      if (Math.abs(p.z) > 1 || Math.abs(p.x) > 0.985 || Math.abs(p.y) > 1)
        return;
      const dock = name === "大嶝島" && !free && s < 4.15;
      const x = dock ? W * 0.065 : ((1 + p.x) * W) / 2,
        y = dock ? Math.max(128, H * 0.22) + 34 : ((1 - p.y) * H) / 2;
      if (y > limit + 8) return;
      let el = labels.get(name);
      if (!el) {
        el = win.document.createElement("span");
        unitBadge(el, name);
        el.style.setProperty("--accent", color);
        overlay.append(el);
        labels.set(name, el);
      }
      if (el.hidden || cut) el.labelOffset = null;
      const landmark = color === gold && !name.includes("投降") && !name.includes("擱淺");
      if (el.hidden) el.hidden = false;
      if (el.badgeSize?.landmark !== landmark) {
        el.classList.toggle("landmark", landmark);
        el.badgeSize = { landmark, w: el.offsetWidth, h: el.offsetHeight };
      }
      const { w, h } = el.badgeSize;
      const slots = [
        [0, front && color === enemy ? -45 : -34],
        [0, -69],
        [58, -42],
        [-58, -42],
        [0, -103],
        [84, -74],
        [-84, -74],
        [0, -137],
        [102, -110],
        [-102, -110],
      ];
      if(front){
        slots.push([116,-32],[-116,-32],[86,38],[-86,38],[0,53],[0,86],[138,-91],[-138,-91]);
      }
      if(front && name.startsWith("國 "))slots.unshift([84,39],[-84,39],[0,49]);
      if (name === "北山斷崖")
        slots.unshift([-Math.min(W * 0.12, 152), -Math.min(H * 0.11, 100)]);
      if (el.labelOffset) slots.unshift(el.labelOffset);
      for (const [dx, dy] of slots) {
        const cx = Math.max(7 + w / 2, Math.min(W - w / 2 - 7, x + dx)),
          cy = y + dy;
        const left = cx - w / 2,
          top = cy - h / 2,
          right = left + w,
          bottom = top + h;
        if (
          top < 8 || bottom > limit ||
          occupied.some((r, index) => {
            // Landmarks may overlap world labels, but never the replay controls.
            if (index >= hudCount && (name === "北山斷崖" || name === "雙鯉湖"))
              return false;
            return right + 6 > r.left && left - 6 < r.right &&
              bottom + 5 > r.top && top - 5 < r.bottom;
          })
        )
          continue;
        occupied.push({ left, right, top, bottom });
        if (
          el.labelOffset &&
          (el.labelOffset[0] !== dx || el.labelOffset[1] !== dy)
        ) {
          el.animate(
            [
              {
                translate:
                  el.labelOffset[0] -
                  dx +
                  "px " +
                  (el.labelOffset[1] - dy) +
                  "px",
              },
              { translate: "0px 0px" },
            ],
            { duration: 190, easing: "ease-out" },
          );
        }
        el.labelOffset = [dx, dy];
        el.style.left = cx + "px";
        el.style.top = cy + "px";
        el.style.setProperty("--angle", Math.atan2(y - cy, x - cx) + "rad");
        const length = dock ? 0 : Math.hypot(y - cy, x - cx);
        el.style.setProperty("--length", length + "px");
        el.style.setProperty(
          "--edge",
          Math.min(
            (w * 0.5 * length) / (Math.abs(x - cx) || 0.001),
            (h * 0.5 * length) / (Math.abs(y - cy) || 0.001),
          ) + "px",
        );
        shown.add(name);
        return;
      }
      el.hidden = true;
    }
    const enemy = "#ff9277",
      roc = "#78caff",
      gold = "#ffda93";
    function follow(name, obj, y, color, range) {
      if (obj.visible)
        place(name, obj.position.clone().add(V(0, y, 0)), color, range);
    }
    if(!front && !inspection)for(const u of moving){
      if(!u.group.visible || (u.enemy && s>=83))continue;
      const p=u.group.position.clone();
      p.y=(landSurface?.(p.x,p.z) ?? height(p.x,p.z))+1.65;
      // Keep a badge on the visible flank when its centre leaves the screen.
      const anchor=world(p).project(camera);
      if(Math.abs(anchor.x)>.88 || Math.abs(anchor.y)>.73 || Math.abs(anchor.z)>1){
        let best=Infinity;
        for(const man of u.group.children){
          if(!man.visible)continue;
          const foot=man.position.clone().multiplyScalar(u.group.scale.x).add(u.group.position);
          foot.y+=1.4;
          const q=world(foot).project(camera);
          if(Math.abs(q.x)>.9||Math.abs(q.y)>.72||Math.abs(q.z)>1)continue;
          const distance=q.x*q.x+q.y*q.y;
          if(distance<best){best=distance;p.copy(foot)}
        }
      }
      place(u.tag.el.textContent,p,u.enemy?enemy:roc,330);
    }
    if (s >= 70) landmark("北山斷崖", [cliff[0] + 11, cliff[1] + 5]);
    if (s >= 48 && s < 86) place("雙鯉湖", V(134, 1.15, 60), gold, 950);
    if (s >= 11 && s < 16) {
      for (const [name, x, z] of [
        ["嚨口", 426, 238],
        ["觀音亭山", 366, 252],
        ["安岐", 244, 202],
        ["古寧頭", 172, -11],
        ["大嶝島", 267, -730],
      ])
        place(name, V(x, 5, z), gold, 2600);
    }
    if (s < 4.15) {
      for (const [i, { group }] of boarding.entries()) {
        if (i !== 7) continue;
        const men = group.children.filter((m) => m.visible);
        if (!group.visible || !men.length) continue;
        const man =
          men.findLast((m) => {
            const p = world(
              m.position.clone().multiplyScalar(group.scale.x),
            ).project(camera);
            return Math.abs(p.x) < 0.85 && Math.abs(p.y) < 0.57;
          }) || men[0];
        const pos = man.position.clone().multiplyScalar(group.scale.x);
        pos.y += 4.5;
        place(
          "共 " + [253, 251, 244][Math.floor(i / 5)] + "團",
          pos,
          enemy,
          190,
        );
      }
      place("大嶝島", V(258, 1, -660), gold, 230);
    }
    if (s >= 4.15 && s < 17) {
      for (const [i, name] of [
        [7, "大嶝島 · 第251團"],
        [2, "後村 · 第253團"],
        [12, "蓮河 · 第244團"],
      ])
        follow(name, fleet[i].o, 14, enemy, 540);
    } else if (s >= 63 && s < 69.5)
      follow("夜間增援 · 古寧頭東側", fleet[1].o, 13, enemy);
    if (s >= 83)
      place(
        "共軍投降",
        V(cliff[0], Math.max(0, height(...cliff)) + 20, cliff[1] - 10),
        gold,
      );
    follow(
      s < 47 ? "P-51 戰機" : s < 70 ? "C-47 · 照明彈" : "B-24 轟炸機",
      air[0],
      5,
      roc,
    );
    if (s >= (live?70:71) && s < 78) follow("P-47 戰機", air[1], 5, roc);
    follow("中榮艦", ship, 19, roc);
    if ((!front || camera.position.distanceTo(orbit.target)<150) && s >= 10 && s < 71) follow("國 戰車排", tanks[0], 9, roc, 640);
    for (const u of moving)
      if (front && !(u.enemy && s >= 83) && (u.enemy || camera.position.distanceTo(orbit.target)<150))
        follow(u.tag.el.textContent, u.group, 7, u.enemy ? enemy : roc, front ? 1200 : 270);
    if(front && camera.position.distanceTo(orbit.target)>=150){
      for(const u of nearbyLabels(scene,moving,camera,W,H,s))
        follow(u.tag.el.textContent,u.group,3,roc,1200);
    }
    function landmark(name, [x, z], range = 345) {
      place(name, V(x, height(x, z) + 2, z), gold, range);
    }
    if (s >= 15) {
      landmark("林厝", lin);
      landmark("北山", north);
      landmark("南山", south);
    }
    for (const [name, x, z, start, end] of locations)
      if (
        name !== "雙鯉湖" &&
        !name.includes("團") &&
        s >= (name === "嚨口" ? 16 : start) &&
        s < end
      ) {
        if (name === "太武山" || name === "金門島")
          place(name, V(x, name === "太武山" ? 53 : 5, z), gold, 1900);
        else landmark(name, [x, z], s < 16 ? 480 : 335);
      }
    if (s >= 30 && s < 37)
      place("退潮露灘 · 船隻擱淺", V(289, 1, beachZ(289) - 12), gold, 230);
    for (let i = 0; i < lieyu.length; i++) {
      const index = (lieyuAnchor + i) % lieyu.length;
      const [x, z] = lieyu[index];
      place("烈嶼", V(x, 7, z), gold, 2200);
      if (shown.has("烈嶼")) {
        lieyuAnchor = index;
        break;
      }
    }
    for (const [name, el] of labels) if (!shown.has(name) && !el.hidden) el.hidden = true;
  }

  function draw(s, baseCamera, atmosphere, drop, minute, land, seconds, updateLens) {
    uniforms.drop.value = drop;
    if (bank) bank.group.visible = active && s < 16;
    root.visible = active;
    atmosphere.visible = !active;
    if (active) {
      updateLens(guide(s, land, seconds));
      if (free && land) {
        const floor = land.surface(camera.position.x, camera.position.z / scene.scale.z);
        if (Number.isFinite(floor) && camera.position.y < floor * scene.scale.y + .82) {
          camera.position.y = floor * scene.scale.y + .82;
          camera.lookAt(orbit.target);
          camera.updateMatrixWorld();
        }
      }
      // fitModel restores the physical basis each frame before this map emphasis.
      if (front) {
        const emphasis=T.MathUtils.smoothstep(camera.position.distanceTo(orbit.target),85,205);
        const factor=1+1.14*emphasis;
        const zoom=V(factor,factor,factor);
        for(const plane of air) if(plane.visible && (s<47 || plane.userData.model==="p47"))
          plane.matrix.scale(V(1+2.3*emphasis,1+2.3*emphasis,1+2.3*emphasis));

        for(const tank of tanks) if(tank.visible) tank.matrix.scale(zoom);
      }
      annotate(s, land?.surface);
    }
    updateTankTier(tanks,active ? camera : baseCamera,win.innerHeight,scene.scale,renderer.domElement);
    fleet.forEach(({ o }, i) => {
      const k = o.visible ? o.scale.x : 0;
      uniforms.flotation.value[i]=o.position.y*scene.scale.y;
      uniforms.hulls.value[i].set(
        o.position.x,
        o.position.z * scene.scale.z,
        Math.sin(o.rotation.y)*k,
        Math.cos(o.rotation.y)*k,
      );
    });
    uniforms.coastTint.value = win.document.querySelector(
      "[data-env=coastalDepth]",
    ).checked
      ? 1
      : 0;
    const u = uniforms;
    const mode = $("#light").value,
      auto = mode === "auto";
    const astro = celestial(minute);
    const day = auto
      ? smooth((astro.sun.y + 0.105) / 0.285)
      : mode === "T1"
        ? 0.35
        : 1;
    const dawn = auto
      ? smooth((astro.sun.y + 0.17) / 0.15) *
        (1 - smooth((astro.sun.y - 0.02) / 0.26))
      : mode === "T1"
        ? 0.94
        : 0;
    if (land) {
      land.windows.visible = day < 0.72;
      land.windows.material.uniforms.night.value = 1 - day;
      land.windows.material.uniforms.clock.value = s;
    }
    u.moonDir.value.copy(astro.moon);
    u.lunar.value = astro.phase;
    if (!active) {
      for (const band of tideBands) band.material.uniforms.brightness.value = 1;
      sun.position.sub(sun.target.position);
      sun.target.position.copy(controls.target);
      land?.lightGroves(1);
      sun.position.normalize().multiplyScalar(430).add(sun.target.position);
      land?.showWoodlot(controls.target,baseCamera);
      updatePeople(baseCamera,win.innerHeight,renderer.domElement);
      renderer.render(scene, baseCamera);
      return;
    }
    const enabled = (id) => ($("[data-env=" + id + "]").checked ? 1 : 0);
    u.day.value = day;
    u.dawn.value = dawn;
    u.clock.value = seconds;
    u.underway.value=s>=63 ? 1-smooth((s-66.9)/.55) : smooth((s-4.2)/1.1)*(1-smooth((s-14)/1.6));
    u.squall.value=1-smooth((s-12)/5);
    const steps=[];
    if(s<4.25) for(const {group} of boarding){
      if(!group.visible)continue;
      for(const man of group.children){
        const f=man.userData.step;
        if(f)steps.push(f);
      }
    }
    const distance=f=>(f[0]-camera.position.x)**2+(f[1]-camera.position.z)**2;
    steps.sort((a,b)=>distance(a)-distance(b));
    u.stepCount.value=Math.min(steps.length,u.footfalls.value.length);
    for(let i=0;i<u.stepCount.value;i++)u.footfalls.value[i].set(...steps[i]);
    renderer.domElement.dataset.crossing=JSON.stringify({steps:steps.length,boats:fleet.filter(b=>b.o.visible).length,deck:boarding.map(b=>b.group.children.length),types:fleet.map(b=>b.o.userData.model),clearance:fleet.map(b=>b.o.userData.clearance).filter(Number.isFinite),roll:fleet[7].o.rotation.z});
    u.motion.value =
      enabled("oceanMotion") * Number($("#surface").value === "live");
    u.glint.value = enabled("sunGlint");
    for (const band of tideBands) {
      const b = band.material.uniforms;
      b.brightness.value = day;
      b.twilight.value = dawn;
      b.motion.value = u.motion.value;
      b.clock.value = u.clock.value;
    }
    u.clouds.value =
      enabled("clouds") *
      ({ W0: 0.24, W1: 0.63, W2: 1 }[$("#weather").value] || 0.6);
    u.haze.value = enabled("fog") * Math.min(1, +$("#density").value / 70);
    u.lightDir.value.copy(
      auto ? astro.sun : V(-0.55, mode === "T1" ? 0.09 : 0.77, 0.3).normalize(),
    );
    dome.position.copy(camera.position);
    ocean.position.set(
      Math.floor(camera.position.x),
      0,
      Math.floor(camera.position.z),
    );
    const fog = scene.fog;
    mist.color.setRGB(
      0.12 + 0.45 * day,
      0.18 + 0.49 * day,
      0.3 + 0.43 * day,
      T.SRGBColorSpace,
    );
    mist.density = (front ? 0.0011 : 0.0027) * u.haze.value;
    scene.fog = mist;
    oldSun = sun.color.clone();
    const strength = sun.intensity,
      oldDirection = sun.position.clone();
    const previousTarget = sun.target.position.clone();
    sun.target.position.copy(orbit.target);
    sun.position.copy(u.lightDir.value);
    if (sun.position.y < 0.04)
      sun.position.copy(astro.moon.y > 0.08 ? astro.moon : V(-0.6, 0.6, -0.35));
    sun.position.y = Math.max(0.26, sun.position.y);
    land?.lightGroves(day);
    sun.position.normalize().multiplyScalar(430).add(sun.target.position);
    sun.color
      .set(0xaac8ff)
      .lerp(new T.Color(0xfff2d9), day)
      .lerp(new T.Color(0xffcd96), dawn);
    sun.intensity = 0.96 + day * 1.33;
    hemi.intensity = baseH * (0.56 + day * 0.29);
    const savedShadow = sun.shadow.intensity;
    // Keep the astronomical night and dawn transitions while grading daylight.
    sun.shadow.intensity = 0.87;
    const key = day * (1 - dawn);
    const airView = smooth((s - 69) / 1.5) * (1 - smooth((s - 76) / 2));
    const fleetView =
      smooth((seconds - 51) / 2) * (1 - smooth((seconds - 61.4) / 1.5));
    mist.density =
      (0.0027 + 0.0031 * key) *
      u.haze.value *
      (1 - 0.94 * smooth((seconds - 108) / 4)) *
      (1 - 0.81 * airView) *
      (1 - 0.89 * fleetView) *
      (0.23 + 0.77 * smooth((seconds - 5) / 4));
    // Sun azimuth, skylight and ground bounce are common to every lens.
    // Use the same direction that drives the sky and ocean reflections.
    const lowSun=day*(1-smooth((u.lightDir.value.y-.12)/.47));
    const savedSky=hemi.color.clone(), savedGround=hemi.groundColor.clone();
    hemi.color.set(0xadc3e0).lerp(new T.Color(0xd3dde4),day);
    hemi.groundColor.set(0x4e483e).lerp(new T.Color(0x9e8564),day);
    const litNight=(1-day)*Math.max(
      smooth((s-16)/.4)*smooth((30-s)/.7),
      smooth((s-63)/.4)*smooth((70-s)/.7),
      smooth((seconds-105.2)/.7)*smooth((109.5-seconds)/.65));
    const shimmer=1+.076*Math.sin(seconds*5.4)+.04*Math.sin(seconds*9.5);
    hemi.intensity=baseH*(.71+.25*day+.21*lowSun+.32*litNight*shimmer);
    sun.intensity+=.44*litNight*shimmer;
    sun.color.lerp(new T.Color(0xffeed6),key).lerp(new T.Color(0xffdbad),lowSun*.76);
    sun.intensity+=.54*key+.49*lowSun;
    sun.shadow.intensity=.74-.045*lowSun;
    mist.color.lerp(new T.Color(0x637589),.62*(1-day));
    mist.color.lerp(new T.Color(0xbac2c3),key)
      .lerp(new T.Color(0xe9ceae),lowSun*.58);
    const sight=camera.position.distanceTo(orbit.target);
    const distant=smooth((sight-70)/210);
    const daylightHaze=(.00104+.00047*lowSun+.00094*(1-day))*u.haze.value;
    mist.density=T.MathUtils.lerp(mist.density,daylightHaze,distant);
    if(front)mist.density=daylightHaze;
    // Retain oblique depth haze while keeping the whole island legible overhead.
    mist.density*=1.-.97*smooth((camera.position.y-24)/63);
    land?.showWoodlot(orbit.target,camera);
    try {
      preflight(camera);
      if (!bank && land && s < 16) bank = departureBank(scene, dadengEdge, land.surface,land.relics);
      if (bank) bank.group.visible = s < 16;
      if(bank&&s<16){
        showQueue(bank,s);
        renderer.domElement.dataset.staging=JSON.stringify(bank.group.userData.staging);
      }
      updatePeople(camera,win.innerHeight,renderer.domElement);
      formations.prepare(camera,win.innerHeight,s,true,front);
      renderer.domElement.dataset.representatives=String(formations.count());
      renderer.render(scene, camera);
    } finally {
      formations.restore();
    }
    sun.shadow.intensity = savedShadow;
    sun.target.position.copy(previousTarget);
    sun.intensity = strength;
    sun.color.copy(oldSun);
    sun.position.copy(oldDirection);
    hemi.intensity = baseH;
    hemi.color.copy(savedSky);
    hemi.groundColor.copy(savedGround);
    scene.fog = fog;
  }
  return {
    draw,
    camera,
    switchMode,
    get active() {
      return active;
    },
    get front() { return front; },

    showFront() { setFront(true); },
    trackTroops() { troops = true; },
    inspect(name) { inspection = viewpoints[name]; },
    reset(keepView = false) {
      if (!keepView) setFront(false);
      free = false;
    },
    dispose() {
      overlay.remove();
      formations.dispose();
      beachTexture.dispose();
      orbit.dispose();
    },
  };
}
