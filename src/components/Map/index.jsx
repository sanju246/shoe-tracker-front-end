"use client";

import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef, useState } from "react";

// Add error handling for missing token
if (!process.env.NEXT_PUBLIC_MAPBOX_TOKEN) {
  throw new Error("Mapbox token is required in .env.local file");
}

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

const Map = () => {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const [mapError, setMapError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentCoordinates, setCurrentCoordinates] = useState(null);
  const [currentAddress, setCurrentAddress] = useState("");
  const [zoom] = useState(13);

  // Add function to fetch address
  const fetchAddress = async (longitude, latitude) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
        {
          headers: {
            "Accept-Language": "en",
            "User-Agent": "YourAppName/1.0",
          },
        }
      );
      const data = await response.json();

      if (data.address) {
        const {
          house_number,
          road,
          building,
          neighbourhood,
          suburb,
          city,
          town,
          village,
          state,
          postcode,
          country,
        } = data.address;

        const detailedParts = [
          [house_number, road].filter(Boolean).join(" "),
          building,
          neighbourhood || suburb,
          city || town || village,
          state,
          postcode,
          country,
        ];

        const detailedAddress = detailedParts.filter(Boolean).join(", ");

        console.log("Setting address to:", detailedAddress);
        setCurrentAddress(detailedAddress);
        return detailedAddress;
      }
      return null;
    } catch (error) {
      console.error("Error fetching address:", error);
      return null;
    }
  };

  useEffect(() => {
    const initializeMapWithData = async () => {
      try {
        const response = await fetch(
          "https://i0y015gj16.execute-api.ap-south-1.amazonaws.com/prod/tracking/latest"
        );
        const data = await response.json();

        console.log({ data });

        if (!data.statusCode === 200 || !data.data) {
          throw new Error("Invalid data format received");
        }

        const accStatus = data?.data?.accStatus;

        const coordinates = {
          longitude: data?.data?.longitude,
          latitude: data?.data?.latitude,
          speed: accStatus.toLowerCase() === "off" ? 0 : data?.data?.speed,
          childName: "Mustak rubby", // ✅ New field
          childId: 402, // ✅ New field
          status: accStatus.toLowerCase() === "off" ? "Not Moving" : "Moving",
          accStatus,
        };

        setCurrentCoordinates(coordinates);
        setIsLoading(false);
        if (!map.current && mapContainer.current) {
          map.current = new mapboxgl.Map({
            container: mapContainer.current,
            style: "mapbox://styles/mapbox/streets-v12",
            center: [coordinates.longitude, coordinates.latitude],
            zoom: zoom,
            attributionControl: true,
          });

          map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

          const el = document.createElement("div");
          el.className = "marker-container";
          el.style.cssText = `
            position: relative;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 4px;
          `;

          const speedIndicator = document.createElement("div");
          speedIndicator.className = "speed-indicator";
          speedIndicator.style.cssText = `
            background-color: #000;
            color: white;
            padding: 2px 8px;
            border-radius: 4px;
            font-size: 12px;
            white-space: nowrap;
            z-index: 1;
            margin-bottom: 5px;
          `;
          speedIndicator.textContent = `${coordinates.speed} km/h`;

          const carElement = document.createElement("div");
          carElement.className = "car-marker";
          carElement.style.cssText = `
            font-size: 40px;
            line-height: 1;
            z-index: 0;
          `;
          carElement.innerHTML = `<img src="https://i.ibb.co.com/6cgpPZzz/image-removebg-preview-2.png">`;

          el.appendChild(speedIndicator);
          el.appendChild(carElement);

          marker.current = new mapboxgl.Marker(el)
            .setLngLat([coordinates.longitude, coordinates.latitude])
            .setPopup(
              new mapboxgl.Popup({ offset: 25 }).setHTML(
                `<div class="text-sm">
                  <p>Longitude: ${coordinates.longitude}</p>
                  <p>Latitude: ${coordinates.latitude}</p>
                  <p>Speed: ${coordinates.speed} km/h</p>
                </div>`
              )
            )
            .addTo(map.current);

          marker.current.speedIndicator = speedIndicator;

          map.current.on("error", (e) => {
            console.error("Mapbox error:", e);
            setMapError("Failed to load map");
          });
        }

        const fetchData = async () => {
          try {
            const response = await fetch(
              "https://i0y015gj16.execute-api.ap-south-1.amazonaws.com/prod/tracking/latest"
            );
            const data = await response.json();

            if (data.statusCode === 200 && data.data) {
              setCurrentCoordinates({
                longitude: data.data.longitude,
                latitude: data.data.latitude,
                speed:
                  data.data.accStatus.toLowerCase() === "off"
                    ? 0
                    : data.data.speed,
                childName: "Mustak rubby", // ✅ New field
                childId: 402, // ✅ New field
                status:
                  data?.data?.accStatus?.toLowerCase() === "off"
                    ? "Not Moving"
                    : "Moving",
                accStatus: data?.data?.accStatus,
              });
            } else {
              console.error("Invalid data format received:", data);
            }
          } catch (error) {
            console.error("Error fetching location data:", error);
          }
        };

        const intervalId = setInterval(fetchData, 5000);
        return () => clearInterval(intervalId);
      } catch (error) {
        console.error("Initialization error:", error);
        setMapError(error.message);
        setIsLoading(false);
      }
    };

    initializeMapWithData();

    return () => {
      map.current?.remove();
    };
  }, [zoom]);

  useEffect(() => {
    if (marker.current && map.current && currentCoordinates) {
      fetchAddress(currentCoordinates.longitude, currentCoordinates.latitude);

      console.log({ currentCoordinates });

      marker.current.setLngLat([
        currentCoordinates.longitude,
        currentCoordinates.latitude,
      ]);

      if (marker.current.speedIndicator) {
        marker.current.speedIndicator.textContent = `${currentCoordinates.speed} km/h`;
      }

      marker.current.getPopup().setHTML(
        `<div class="text-sm space-y-1">
          <p class="font-medium">${currentAddress || "Loading address..."}</p>
          <p>Child Name: ${currentCoordinates?.childName}</p>
          <p>Child ID: ${currentCoordinates?.childId}</p>
          <p>Longitude: ${currentCoordinates?.longitude?.toFixed(4)}</p>
          <p>Latitude: ${currentCoordinates?.latitude?.toFixed(4)}</p>
          ${
            currentCoordinates?.accStatus?.toLowerCase() === "off"
              ? `<p>Engine: Off</p>`
              : `<p>Engine: On</p>
                 <p>Status: ${currentCoordinates?.status}</p>
                 <p>Speed: ${currentCoordinates?.speed} km/h</p>`
          }
        </div>`
      );
    }
  }, [currentCoordinates, currentAddress]);

  return (
    <div className="relative w-full h-screen">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded-lg">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-600">Loading map...</p>
          </div>
        </div>
      )}
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded-lg">
          <p className="text-red-500">{mapError}</p>
        </div>
      )}
      <div
        ref={mapContainer}
        className="absolute inset-0 rounded-lg"
        aria-label="Map showing child location"
        role="region"
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
};

export default Map;
